import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import "dotenv/config";
import { createApp } from "../src/app.js";
import { createDefaultRateLimiters } from "../src/middleware/rateLimit.middleware.js";
import pool from "../src/config/database.js";

const runId = Date.now();
const customerEmail = `customer.${runId}@shopnexa.test`;
const injectionEmail = `inject.${runId}@shopnexa.test`;
const adminEmail = `admin.${runId}@shopnexa.test`;
const inactiveEmail = `inactive.${runId}@shopnexa.test`;
const strongPassword = "Str0ng!Password123";
const newPassword = "N3w!Str0ngPassword456";

let server;
let baseUrl;
let baselineProducts = [];
const createdUserIds = [];
const createdCategoryIds = [];
const createdProductIds = [];

const requestJson = async (
  path,
  { method = "GET", token = null, body = undefined } = {},
) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  return { status: res.status, body: json };
};

before(async () => {
  const [rows] = await pool.query(
    "SELECT id, name, price, stock, category_id FROM products ORDER BY id",
  );
  baselineProducts = rows;

  // Uses default real JWT + MySQL verifier (NO mock!)
  // Relax rate limits strictly for this security test suite (dedicated rate-limit tests use production limits).
  const app = createApp({
    rateLimiters: createDefaultRateLimiters({
      login: { max: 100 },
      register: { max: 100 },
      checkout: { max: 100 },
      coupons: { max: 100 },
    }),
  });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (createdProductIds.length > 0) {
    await pool.query("DELETE FROM products WHERE id IN (?)", [createdProductIds]);
  }
  if (createdCategoryIds.length > 0) {
    await pool.query("DELETE FROM categories WHERE id IN (?)", [createdCategoryIds]);
  }
  if (createdUserIds.length > 0) {
    await pool.query("DELETE FROM revoked_tokens WHERE customer_id IN (?)", [
      createdUserIds,
    ]);
    await pool.query("DELETE FROM customers WHERE id IN (?)", [createdUserIds]);
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await pool.end();
});

describe("ShopNexa Authentication & Authorization Security Suite", () => {
  let customerId;
  let customerToken;
  let adminId;
  let adminToken;
  let inactiveUserId;
  let testCategoryId;
  let testProductId;

  describe("Registration Security", () => {
    it("registers a valid customer and stores bcrypt hash without exposing password_hash", async () => {
      const res = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Test Customer",
          email: customerEmail.toUpperCase(),
          phone: "+8801700000001",
          password: strongPassword,
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.email, customerEmail);
      assert.equal(res.body.data.role, "customer");
      assert.equal(res.body.data.status, "active");
      assert.equal(res.body.data.password_hash, undefined);
      assert.equal(res.body.data.token_version, undefined);

      customerId = res.body.data.id;
      createdUserIds.push(customerId);

      // Verify DB stores bcrypt hash, never plaintext
      const [[dbRow]] = await pool.query(
        "SELECT password_hash, role FROM customers WHERE id = ?",
        [customerId],
      );
      assert.ok(dbRow.password_hash.startsWith("$2"));
      assert.notEqual(dbRow.password_hash, strongPassword);
      assert.equal(dbRow.role, "customer");
    });

    it("rejects duplicate email with 409", async () => {
      const res = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Duplicate User",
          email: customerEmail,
          password: strongPassword,
        },
      });
      assert.equal(res.status, 409);
    });

    it("rejects invalid email with 400", async () => {
      const res = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Bad Email",
          email: "not-an-email",
          password: strongPassword,
        },
      });
      assert.equal(res.status, 400);
    });

    it("rejects missing required fields with 400", async () => {
      const res = await requestJson("/api/auth/register", {
        method: "POST",
        body: { email: `missing.${runId}@shopnexa.test` },
      });
      assert.equal(res.status, 400);
    });

    it("rejects weak password with 400", async () => {
      for (const weak of ["123456", "password", "NoNumber!", "nouppercase1!"]) {
        const res = await requestJson("/api/auth/register", {
          method: "POST",
          body: {
            name: "Weak Pass",
            email: `weak.${runId}@shopnexa.test`,
            password: weak,
          },
        });
        assert.equal(res.status, 400, `Expected 400 for weak password "${weak}"`);
      }
    });

    it("prevents admin role injection on public registration", async () => {
      const res = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Role Injector",
          email: injectionEmail,
          password: strongPassword,
          role: "admin",
          status: "active",
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.data.role, "customer");
      createdUserIds.push(res.body.data.id);

      const [[dbRow]] = await pool.query(
        "SELECT role FROM customers WHERE id = ?",
        [res.body.data.id],
      );
      assert.equal(dbRow.role, "customer");
    });
  });

  describe("Login Security", () => {
    it("logs in with valid credentials and returns JWT + sanitized user", async () => {
      const res = await requestJson("/api/auth/login", {
        method: "POST",
        body: { email: customerEmail, password: strongPassword },
      });

      assert.equal(res.status, 200);
      assert.ok(res.body.data.token);
      assert.equal(res.body.data.tokenType, "Bearer");
      assert.equal(res.body.data.user.password_hash, undefined);
      assert.equal(res.body.data.user.role, "customer");
      customerToken = res.body.data.token;
    });

    it("returns identical generic 401 message for wrong password and unknown email", async () => {
      const wrongPwd = await requestJson("/api/auth/login", {
        method: "POST",
        body: { email: customerEmail, password: "Wrong!Password999" },
      });
      const unknownEmail = await requestJson("/api/auth/login", {
        method: "POST",
        body: {
          email: `unknown.${runId}@shopnexa.test`,
          password: strongPassword,
        },
      });

      assert.equal(wrongPwd.status, 401);
      assert.equal(unknownEmail.status, 401);
      assert.equal(wrongPwd.body.message, unknownEmail.body.message);
    });

    it("rejects login for inactive account with 403", async () => {
      const reg = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Inactive User",
          email: inactiveEmail,
          password: strongPassword,
        },
      });
      inactiveUserId = reg.body.data.id;
      createdUserIds.push(inactiveUserId);

      await pool.query("UPDATE customers SET status = 'inactive' WHERE id = ?", [
        inactiveUserId,
      ]);

      const res = await requestJson("/api/auth/login", {
        method: "POST",
        body: { email: inactiveEmail, password: strongPassword },
      });
      assert.equal(res.status, 403);
    });
  });

  describe("JWT Verification Security", () => {
    it("rejects missing token with 401", async () => {
      const res = await requestJson("/api/auth/me");
      assert.equal(res.status, 401);
    });

    it("rejects malformed token with 401", async () => {
      const res = await requestJson("/api/auth/me", {
        token: "not.a.valid.jwt",
      });
      assert.equal(res.status, 401);
    });

    it("rejects tampered token signature with 401", async () => {
      const parts = customerToken.split(".");
      const tampered = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -2)}AA`;
      const res = await requestJson("/api/auth/me", { token: tampered });
      assert.equal(res.status, 401);
    });

    it("rejects expired token with 401", async () => {
      const expired = jwt.sign(
        { sub: String(customerId), tv: 1 },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          issuer: process.env.JWT_ISSUER,
          audience: process.env.JWT_AUDIENCE,
          jwtid: crypto.randomUUID(),
          expiresIn: "-10s",
        },
      );
      const res = await requestJson("/api/auth/me", { token: expired });
      assert.equal(res.status, 401);
    });

    it("rejects wrong issuer with 401", async () => {
      const badIss = jwt.sign(
        { sub: String(customerId), tv: 1 },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          issuer: "wrong-issuer",
          audience: process.env.JWT_AUDIENCE,
          jwtid: crypto.randomUUID(),
          expiresIn: "5m",
        },
      );
      const res = await requestJson("/api/auth/me", { token: badIss });
      assert.equal(res.status, 401);
    });

    it("rejects wrong audience with 401", async () => {
      const badAud = jwt.sign(
        { sub: String(customerId), tv: 1 },
        process.env.JWT_SECRET,
        {
          algorithm: "HS256",
          issuer: process.env.JWT_ISSUER,
          audience: "wrong-audience",
          jwtid: crypto.randomUUID(),
          expiresIn: "5m",
        },
      );
      const res = await requestJson("/api/auth/me", { token: badAud });
      assert.equal(res.status, 401);
    });

    it("rejects unsupported algorithms (HS512 and none) with 401", async () => {
      const hs512 = jwt.sign(
        { sub: String(customerId), tv: 1 },
        process.env.JWT_SECRET,
        {
          algorithm: "HS512",
          issuer: process.env.JWT_ISSUER,
          audience: process.env.JWT_AUDIENCE,
          jwtid: crypto.randomUUID(),
          expiresIn: "5m",
        },
      );
      assert.equal(
        (await requestJson("/api/auth/me", { token: hs512 })).status,
        401,
      );

      const header = Buffer.from(
        JSON.stringify({ alg: "none", typ: "JWT" }),
      ).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({
          sub: String(customerId),
          tv: 1,
          iss: process.env.JWT_ISSUER,
          aud: process.env.JWT_AUDIENCE,
          jti: crypto.randomUUID(),
          exp: Math.floor(Date.now() / 1000) + 300,
        }),
      ).toString("base64url");
      const algNone = `${header}.${payload}.`;
      assert.equal(
        (await requestJson("/api/auth/me", { token: algNone })).status,
        401,
      );
    });
  });

  describe("Authorization & RBAC Protection", () => {
    before(async () => {
      // Authorized provisioning via DB (no public admin registration endpoint exists)
      const reg = await requestJson("/api/auth/register", {
        method: "POST",
        body: {
          name: "Test Admin",
          email: adminEmail,
          password: strongPassword,
        },
      });
      adminId = reg.body.data.id;
      createdUserIds.push(adminId);
      await pool.query("UPDATE customers SET role = 'admin' WHERE id = ?", [
        adminId,
      ]);

      const login = await requestJson("/api/auth/login", {
        method: "POST",
        body: { email: adminEmail, password: strongPassword },
      });
      assert.equal(login.status, 200);
      assert.equal(login.body.data.user.role, "admin");
      adminToken = login.body.data.token;
    });

    it("returns 401 for unauthenticated requests to admin category/product routes", async () => {
      assert.equal(
        (
          await requestJson("/api/categories", {
            method: "POST",
            body: { name: `Unauth Cat ${runId}` },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await requestJson("/api/products", {
            method: "POST",
            body: { name: "Unauth Prod", price: 10, stock: 1, category_id: 1 },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await requestJson("/api/products/1", {
            method: "PUT",
            body: { name: "Unauth Prod", price: 10, stock: 1 },
          })
        ).status,
        401,
      );
      assert.equal(
        (await requestJson("/api/products/1", { method: "DELETE" })).status,
        401,
      );
      assert.equal(
        (await requestJson("/api/products/unassigned")).status,
        401,
      );
    });

    it("returns 403 when customer attempts admin category/product write routes", async () => {
      assert.equal(
        (
          await requestJson("/api/categories", {
            method: "POST",
            token: customerToken,
            body: { name: `Cust Cat ${runId}` },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await requestJson("/api/products", {
            method: "POST",
            token: customerToken,
            body: { name: "Cust Prod", price: 10, stock: 1, category_id: 1 },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await requestJson("/api/products/1", {
            method: "PUT",
            token: customerToken,
            body: { name: "Cust Prod", price: 10, stock: 1 },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await requestJson("/api/products/1", {
            method: "DELETE",
            token: customerToken,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await requestJson("/api/products/unassigned", {
            token: customerToken,
          })
        ).status,
        403,
      );
    });

    it("allows admin to manage categories and products", async () => {
      const cat = await requestJson("/api/categories", {
        method: "POST",
        token: adminToken,
        body: { name: `Auth Cat ${runId}` },
      });
      assert.equal(cat.status, 201);
      testCategoryId = cat.body.categoryId;
      createdCategoryIds.push(testCategoryId);

      const prod = await requestJson("/api/products", {
        method: "POST",
        token: adminToken,
        body: {
          name: `Auth Prod ${runId}`,
          price: 120,
          stock: 8,
          category_id: testCategoryId,
        },
      });
      assert.equal(prod.status, 201);
      testProductId = prod.body.productId;
      createdProductIds.push(testProductId);

      const upd = await requestJson(`/api/products/${testProductId}`, {
        method: "PUT",
        token: adminToken,
        body: {
          name: `Auth Prod Updated ${runId}`,
          price: 130,
          stock: 7,
          category_id: testCategoryId,
        },
      });
      assert.equal(upd.status, 200);

      const del = await requestJson(`/api/products/${testProductId}`, {
        method: "DELETE",
        token: adminToken,
      });
      assert.equal(del.status, 200);
    });

    it("allows public reads for products and categories", async () => {
      assert.equal((await requestJson("/api/categories")).status, 200);
      assert.equal((await requestJson("/api/products")).status, 200);
    });

    it("allows customer to read and update own profile, but blocks role escalation", async () => {
      const me = await requestJson("/api/auth/me", { token: customerToken });
      assert.equal(me.status, 200);
      assert.equal(me.body.data.email, customerEmail);
      assert.equal(me.body.data.password_hash, undefined);

      const escalate = await requestJson("/api/auth/profile", {
        method: "PUT",
        token: customerToken,
        body: { role: "admin" },
      });
      assert.equal(escalate.status, 403);

      const update = await requestJson("/api/auth/profile", {
        method: "PUT",
        token: customerToken,
        body: { name: "Updated Customer Name", phone: "+8801711111111" },
      });
      assert.equal(update.status, 200);
      assert.equal(update.body.data.name, "Updated Customer Name");
      assert.equal(update.body.data.role, "customer");
    });

    it("does not expose an endpoint allowing customers to delete another account", async () => {
      const res = await requestJson(`/api/auth/users/${adminId}`, {
        method: "DELETE",
        token: customerToken,
      });
      assert.equal(res.status, 404);
    });
  });

  describe("Password Change, Logout & Token Revocation", () => {
    it("rejects logout without token (401) and revokes token on logout", async () => {
      assert.equal(
        (await requestJson("/api/auth/logout", { method: "POST" })).status,
        401,
      );

      const out = await requestJson("/api/auth/logout", {
        method: "POST",
        token: customerToken,
      });
      assert.equal(out.status, 200);

      // Revoked token must now be rejected with 401
      const afterLogout = await requestJson("/api/auth/me", {
        token: customerToken,
      });
      assert.equal(afterLogout.status, 401);

      // Verify raw JWT is NOT stored in revoked_tokens
      const [revRows] = await pool.query(
        "SELECT jti FROM revoked_tokens WHERE customer_id = ?",
        [customerId],
      );
      assert.equal(revRows.length, 1);
      assert.notEqual(revRows[0].jti, customerToken);
    });

    it("verifies old password and invalidates prior tokens after password change", async () => {
      const login1 = await requestJson("/api/auth/login", {
        method: "POST",
        body: { email: customerEmail, password: strongPassword },
      });
      assert.equal(login1.status, 200);
      const tokenBeforeChange = login1.body.data.token;

      const badChange = await requestJson("/api/auth/change-password", {
        method: "PATCH",
        token: tokenBeforeChange,
        body: {
          currentPassword: "Wrong!Password",
          newPassword,
        },
      });
      assert.equal(badChange.status, 400);

      const goodChange = await requestJson("/api/auth/change-password", {
        method: "PATCH",
        token: tokenBeforeChange,
        body: {
          currentPassword: strongPassword,
          newPassword,
        },
      });
      assert.equal(goodChange.status, 200);

      // Old token invalidated immediately via token_version bump
      const oldTokenCheck = await requestJson("/api/auth/me", {
        token: tokenBeforeChange,
      });
      assert.equal(oldTokenCheck.status, 401);

      // Old password fails, new password succeeds
      assert.equal(
        (
          await requestJson("/api/auth/login", {
            method: "POST",
            body: { email: customerEmail, password: strongPassword },
          })
        ).status,
        401,
      );
      assert.equal(
        (
          await requestJson("/api/auth/login", {
            method: "POST",
            body: { email: customerEmail, password: newPassword },
          })
        ).status,
        200,
      );
    });

    it("preserves all existing baseline product records", async () => {
      const [current] = await pool.query(
        "SELECT id, name, price, stock, category_id FROM products WHERE id IN (?) ORDER BY id",
        [baselineProducts.map((p) => p.id)],
      );
      assert.deepEqual(current, baselineProducts);
    });
  });
});
