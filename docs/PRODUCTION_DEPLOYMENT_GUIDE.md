# ShopNexa — Production Deployment Guide

> **Note:** No public deployment or DNS changes were executed during QA. Follow this guide when you approve production launch.

---

## 1. Recommended Architecture

Deploy ShopNexa behind **Nginx** using a **single origin** (recommended) to eliminate cross-origin CORS complexity and keep security tight:

```
Internet (HTTPS :443)
  └── Nginx Reverse Proxy
        ├── /            → Static SPA build (frontend/dist/) with SPA fallback
        └── /api/*       → Node.js / Express backend (http://127.0.0.1:5000)
                             └── MySQL 8.x (private network / localhost, TLS if remote)
```

---

## 2. Prerequisites

- Linux server (Ubuntu 22.04/24.04 LTS recommended) or managed equivalent
- **Node.js** LTS (v20+ or v22+; verified locally on v26.13.1)
- **MySQL 8.x** with InnoDB & UTC timezone support
- **Nginx** + **Certbot** (Let's Encrypt) for TLS/HTTPS
- Process manager: **PM2** or **systemd**

---

## 3. MySQL Database Configuration

1. Create the database with `utf8mb4`:
   ```sql
   CREATE DATABASE shopnexa_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Create a **least-privilege** application user (do **not** use `root` in production):
   ```sql
   CREATE USER 'shopnexa_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
   GRANT SELECT, INSERT, UPDATE, DELETE ON shopnexa_db.* TO 'shopnexa_app'@'localhost';
   FLUSH PRIVILEGES;
   ```
3. Run migrations `001` through `015` from `backend/database/migrations/` in numeric order (never reset an existing populated database).
4. Ensure session timezone stays UTC (`database.js` enforces `SET time_zone = '+00:00'`).
5. **Provision initial Admin user:** The current DB has no admin account (`role='admin'`). Insert one securely using `backend/src/utils/password.js` (`hashPassword`) via a one-off script — never expose public admin registration.
6. For remote/managed MySQL, enable TLS (`ssl: { rejectUnauthorized: true }`) in `backend/src/config/database.js` and remove `allowPublicKeyRetrieval: true`.

---

## 4. Environment Variables

Copy templates and fill real values securely (never commit `.env` files):

### Backend (`backend/.env`)
See [backend/.env.example](file:///D:/shopnexa/backend/.env.example):
- `NODE_ENV=production`
- `PORT=5000`
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`
- `JWT_SECRET`: generate with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"` (minimum 32 chars; never reuse dev secrets)
- `JWT_ISSUER=shopnexa-api`
- `JWT_AUDIENCE=shopnexa-clients`
- `JWT_EXPIRES_IN=15m`
- `TRUST_PROXY=1` (critical behind Nginx so rate limiting uses the real client IP!)
- `RATE_LIMIT_*` (tune as needed; defaults are preconfigured)
- `FREE_SHIPPING_THRESHOLD=5000`, `STANDARD_SHIPPING_COST=60`

### Frontend (`frontend/.env.production`)
See [frontend/.env.example](file:///D:/shopnexa/frontend/.env.example):
- Same-origin Nginx proxy (recommended): `VITE_API_BASE_URL=/api`
- Separate API domain (requires CORS configuration on proxy/API): `VITE_API_BASE_URL=https://api.yourdomain.com/api`

---

## 5. Build Frontend

```bash
cd frontend
npm ci
npm run build
```

Upload/sync `frontend/dist/` to `/var/www/shopnexa/dist/`.

---

## 6. Deploy Backend

```bash
cd backend
npm ci --omit=dev   # excludes devDependencies (nodemon/minimatch)
```

Start with **PM2**:
```bash
pm2 start src/app.js --name shopnexa-api --env production
pm2 save
pm2 startup
```

*(Bind to localhost or firewall port `5000` so only Nginx can reach it directly.)*

---

## 7. Nginx Reverse Proxy, HTTPS, SPA Fallback & Security Headers

```nginx
# Rate limit zone (defense-in-depth alongside Express rate limiter)
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=20r/s;

server {
    listen 80;
    server_name shopnexa.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name shopnexa.example.com;

    # TLS certificates (managed via Certbot / Let's Encrypt)
    ssl_certificate     /etc/letsencrypt/live/shopnexa.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/shopnexa.example.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;

    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "no-referrer" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self';" always;

    # Static SPA build
    root /var/www/shopnexa/dist;
    index index.html;

    # Immutable cache for hashed Vite assets
    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # Restrict internal DB diagnostic route from public internet (optional)
    location = /api/db-test {
        allow 127.0.0.1;
        deny all;
        proxy_pass http://127.0.0.1:5000;
    }

    # Backend API proxy
    location /api/ {
        limit_req zone=api_limit burst=40 nodelay;
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        client_max_body_size 200k;
    }

    # SPA routing fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable HTTPS certificate:
```bash
sudo certbot --nginx -d shopnexa.example.com
```

### CORS Note
When serving both `/` and `/api/` from the same domain via Nginx (above), **no CORS headers are required**. If you split frontend (`shopnexa.example.com`) and API (`api.shopnexa.example.com`), add strict origin allowlisting (never `*` with credentials) in Nginx or Express.

---

## 8. Health Checks & Logging

- **Internal DB / API Check:** `curl -sf http://127.0.0.1:5000/api/db-test` (expected `200`, `{"message":"MySQL connected successfully!"}`).
- **Frontend Check:** `curl -sI https://shopnexa.example.com/` (expected `200 OK` + HSTS/CSP headers).
- **Logs:** Monitor `pm2 logs shopnexa-api` and Nginx access/error logs; configure `pm2-logrotate` or `logrotate` to prevent disk exhaustion.

---

## 9. Database Backup Strategy

Automate daily compressed backups (`crontab -e`):
```bash
0 2 * * * mysqldump --single-transaction --routines --triggers -u shopnexa_backup -p"$DB_BACKUP_PASS" shopnexa_db | gzip > /var/backups/shopnexa/db_$(date +\%F).sql.gz
```
- Retain 14–30 days locally + copy offsite (encrypted S3/object storage).
- Periodically test restoring a backup into a staging database.

---

## 10. Rollback Procedure

1. **Before every release:** Keep the previous `frontend/dist/` folder (e.g., `/var/www/shopnexa/releases/<timestamp>`) and take a fresh `mysqldump` snapshot before running any new migrations.
2. **Application rollback:**
   - Repoint Nginx symlink (or copy previous `dist/`) and run `sudo nginx -s reload`.
   - Checkout previous backend release tag, run `npm ci --omit=dev`, and run `pm2 reload shopnexa-api`.
3. **Database rollback:** Restore only if a migration corrupted data — restore from the pre-release `.sql.gz` dump into a verified DB instance and switch connection string cleanly.
4. **Post-rollback verification:** Check `/api/db-test`, load `/`, test login, product list, and admin dashboard.

---

## 11. Pre-Launch Checklist

- [ ] Strong unique `JWT_SECRET` generated (`>= 32` bytes) and stored only in server `.env`.
- [ ] Dedicated least-privilege MySQL user created; remote DB TLS enabled if applicable.
- [ ] `TRUST_PROXY=1` set behind Nginx.
- [ ] Production Admin account securely provisioned.
- [ ] HTTPS certificate active and HTTP → HTTPS redirect verified.
- [ ] HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` verified on live response headers.
- [ ] Automated daily MySQL backup configured and tested.
- [ ] `pm2 logs` clean; `/api/db-test` restricted or routed to internal monitor.
- [ ] Smoke-test real customer & admin logins post-deployment.
