# ShopNexa — Shipment Management Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Architecture:** Route → Auth Middleware → Controller → Validator → Service → Repository → MySQL

---

## 1. Files

- **Routes:** [shipments.routes.js](file:///D:/shopnexa/backend/src/routes/shipments.routes.js) (`/api/admin/shipments`)
- **Controller:** [shipments.controller.js](file:///D:/shopnexa/backend/src/controllers/shipments.controller.js)
- **Validator:** [shipments.validator.js](file:///D:/shopnexa/backend/src/validators/shipments.validator.js)
- **Service:** [shipments.service.js](file:///D:/shopnexa/backend/src/services/shipments.service.js)
- **Repository:** [shipments.repository.js](file:///D:/shopnexa/backend/src/repositories/shipments.repository.js)
- **Customer order hydration:** [orders.service.js](file:///D:/shopnexa/backend/src/services/orders.service.js) (`GET /api/orders/:id`)
- **App wiring:** [app.js](file:///D:/shopnexa/backend/src/app.js)

Uses the existing `shipments` table (migration `008`). No schema changes were required.

---

## 2. API Endpoints

All `/api/admin/shipments` endpoints require `auth.authenticate` (`401`) and `auth.requireAdmin` (`403`).

| Method | Endpoint | Auth | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `POST` | `/api/admin/shipments` | Admin | Create shipment for an eligible order (`confirmed`, `processing`, `shipped`) | `201`, `400`, `401`, `403`, `404`, `409`, `500` |
| `GET` | `/api/admin/shipments` | Admin | List shipments (`status`, `order_id`, `page`, `limit`) joined with `order_number` | `200`, `400`, `401`, `403`, `500` |
| `GET` | `/api/admin/shipments/:id` | Admin | Get shipment by ID | `200`, `400`, `401`, `403`, `404`, `500` |
| `PUT` | `/api/admin/shipments/:id` | Admin | Update `courier_name` and/or `tracking_number` | `200`, `400`, `401`, `403`, `404`, `409`, `500` |
| `PATCH` | `/api/admin/shipments/:id/status` | Admin | Transition `shipping_status` and manage `shipped_at` / `delivered_at` | `200`, `400`, `401`, `403`, `404`, `409`, `500` |
| `GET` | `/api/orders/:id` | Customer (owner) | Returns order details including its `shipments` array (`404` on other users' orders) | `200`, `400`, `401`, `404`, `500` |

---

## 3. Shipment Lifecycle & Valid Transitions

```text
pending          -> packed | shipped | cancelled
packed           -> shipped | cancelled
shipped          -> in_transit | out_for_delivery | delivered | failed | returned
in_transit       -> out_for_delivery | delivered | failed | returned
out_for_delivery -> delivered | failed | returned
delivered        -> returned
failed           -> packed | shipped | returned | cancelled
returned         -> (terminal)
cancelled        -> (terminal)
```

- **Initial status on creation:** `'pending'` (default), `'packed'`, or `'shipped'`.
- **Eligible order statuses for creation:** `'confirmed'`, `'processing'`, `'shipped'` (rejects `'pending'`, `'delivered'`, `'cancelled'`, `'refunded'` with `409`).
- **Auto-timestamps (UTC):**
  - Moving to `'shipped'` sets `shipped_at` to current UTC timestamp if not already set.
  - Moving to `'delivered'` sets `delivered_at` to current UTC timestamp (and backfills `shipped_at` if null).
  - Enforces `delivered_at >= shipped_at` in both service validation and MySQL `chk_shipments_delivery_after_shipped` (`400` on violation).
- **Order lifecycle decoupling:** Shipment status changes do not silently force-mutate `orders.order_status`, preventing unintended violations of `ALLOWED_ORDER_TRANSITIONS`.

---

## 4. Integrity & Concurrency Guarantees

- **Anti-spoofing (`customer_id`):** Always derived from authoritative `orders.customer_id` inside the transaction; any client-supplied `customer_id` is ignored.
- **Duplicate active shipment prevention:** `createShipmentService` locks the `orders` row (`FOR UPDATE`), then checks `findActiveShipmentByOrderRepository(order.id, conn, { forUpdate: true })` (excluding `'cancelled'`, `'failed'`, `'returned'`). Concurrent creations for the same order are serialized by the order row lock → exactly one `201` and one `409`.
- **Unique tracking number:** Checked inside the transaction using `conn` and backed by `uk_shipments_tracking_number`; duplicate errors (`ER_DUP_ENTRY`) return `409`.
- **Mass assignment protection:** `PUT /:id` allows only `courier_name` and `tracking_number` (max 120 chars each).

---

## 5. Improvements Made During Finalization

1. Mounted `/api/admin/shipments` in [app.js](file:///D:/shopnexa/backend/src/app.js).
2. Fixed 6-hour UTC timezone drift on `TIMESTAMP` columns (`shipped_at`, `delivered_at`) via `timezone: "Z"` and `SET time_zone = '+00:00'` in [database.js](file:///D:/shopnexa/backend/src/config/database.js).
3. Passed transaction connection `conn` into `findShipmentByTrackingNumberRepository` inside `createShipmentService`.
4. Added strict ISO-8601 regex validation for `shipped_at` and `delivered_at` in [shipments.validator.js](file:///D:/shopnexa/backend/src/validators/shipments.validator.js).
5. Mapped MySQL `ER_CHECK_CONSTRAINT_VIOLATED` (errno `3819`) to HTTP `400` in [shipments.service.js](file:///D:/shopnexa/backend/src/services/shipments.service.js).

---

## 6. Verification Results

Tested in [finalization.test.js](file:///D:/shopnexa/backend/tests/finalization.test.js):

- Anonymous (`401`) and customer (`403`) blocked on all 5 admin endpoints.
- Nonexistent (`404`) and `pending` (`409`) orders rejected on creation.
- Spoofed `customer_id` ignored; `customer_id` matched `orders.customer_id`.
- Duplicate active shipment rejected (`409`) and duplicate tracking number rejected (`409`).
- Concurrent creation via `Promise.all` produced strictly `[201, 409]`.
- Invalid transitions (`pending -> delivered`, `delivered -> pending`) rejected (`409`).
- Valid lifecycle (`pending -> packed -> shipped -> in_transit -> out_for_delivery -> delivered`) auto-populated UTC `shipped_at` and `delivered_at`.
- `delivered_at < shipped_at` rejected (`400`) across UTC DB roundtrip.
- Customer ownership verified: Customer A sees shipment on `GET /api/orders/:id`; Customer B gets `404`.

**Result:** All shipment tests passed (`0` failed); `0` leftover test shipment rows in database.
