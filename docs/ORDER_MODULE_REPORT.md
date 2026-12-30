# ShopNexa — Order Management Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Architecture:** Route → Auth Middleware → Controller → Validator → Service → Repository → MySQL

---

## 1. Files

- **Routes:** [orders.routes.js](file:///D:/shopnexa/backend/src/routes/orders.routes.js) (`/api/orders` and `/api/admin/orders`)
- **Controller:** [orders.controller.js](file:///D:/shopnexa/backend/src/controllers/orders.controller.js)
- **Validator:** [orders.validator.js](file:///D:/shopnexa/backend/src/validators/orders.validator.js)
- **Service:** [orders.service.js](file:///D:/shopnexa/backend/src/services/orders.service.js)
- **Repository:** [orders.repository.js](file:///D:/shopnexa/backend/src/repositories/orders.repository.js)

---

## 2. API Endpoints

| Method | Endpoint | Auth | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/orders` | Customer | List authenticated customer's orders (`status`, `page`, `limit`) | `200`, `400`, `401`, `500` |
| `GET` | `/api/orders/:id` | Customer | Get owned order details including `items` snapshots and `payments` | `200`, `400`, `401`, `404`, `500` |
| `POST` | `/api/orders/:id/cancel` | Customer | Cancel eligible own order (`pending` or `confirmed`) & restore stock once | `200`, `400`, `401`, `404`, `409`, `500` |
| `GET` | `/api/admin/orders` | Admin | List all orders (`status`, `page`, `limit`) | `200`, `400`, `401`, `403`, `500` |
| `PATCH` | `/api/admin/orders/:id/status` | Admin | Update `order_status` (transition-validated) and/or `payment_status` | `200`, `400`, `401`, `403`, `404`, `409`, `500` |

---

## 3. Order Status Lifecycle & Valid Transitions

```text
pending    -> confirmed | cancelled
confirmed  -> processing | cancelled
processing -> shipped | cancelled
shipped    -> delivered
delivered  -> (terminal)
cancelled  -> (terminal)
refunded   -> (terminal)
```

- **Customer cancellation** is restricted to `'pending'` and `'confirmed'` orders only (`409` otherwise).
- **Admin cancellation** is allowed from `'pending'`, `'confirmed'`, or `'processing'`.
- **Payment statuses supported:** `'pending'`, `'paid'`, `'failed'`, `'refunded'` (setting `'paid'` populates `payments.paid_at` if null).
- Invalid transitions return `409 Conflict`.

---

## 4. Historical Order Item Snapshots

`order_items` persists `product_id`, `product_name`, `unit_price`, `quantity`, and `subtotal` at checkout time. Updating a product's `name` or `price` later does **not** alter historical orders.

---

## 5. Inventory Restoration (Duplicate-Proof)

On cancellation (customer or admin), `restoreOrderInventoryOnce()` runs inside the same transaction:
1. Locks `orders` row (`FOR UPDATE`) and verifies it is not already `'cancelled'`.
2. Marks pending COD payment rows as `'cancelled'` (unless admin explicitly supplied a `payment_status`).
3. For each `order_items` row (ordered by `product_id ASC`), inserts a `'return'` row into `inventory_movements` first.
4. Backed by `uk_inventory_movements_unique_ref (product_id, movement_type, reference_type, reference_id)`:
   - Only if the `return` movement succeeds does `products.stock` get incremented.
   - If a duplicate `return` movement hits `ER_DUP_ENTRY`, stock increment is skipped — guaranteeing **zero duplicate stock restoration**.

---

## 6. Security

- Customer routes scope queries by `customer_id = req.user.id` (`404` on other customers' orders — prevents IDOR).
- Admin routes enforce `auth.authenticate` (`401`) and `auth.requireAdmin` (`403`).
- Parameterized SQL throughout; invalid IDs/statuses rejected with `400`.

---

## 7. Full Test Suite Results

Command executed: `node --test tests/cart-checkout-orders.test.js tests/auth.security.test.js tests/categories.integration.test.js`

- **Total:** `71` tests across `12` suites
- **Passed:** `71`
- **Failed:** `0`
- **Duration:** `5125.3 ms`

Suite breakdown:
- Authentication & Authorization Security Suite: **25 / 25 passed**
- Cart, Checkout, Order, Inventory & Coupon Suite: **18 / 18 passed**
- Category Module Tests (1–20): **20 / 20 passed**
- Product-Category Integration & Regression Tests (1–8): **8 / 8 passed**

**Post-test database state verified:** `0` leftover rows across `categories`, `customers`, `revoked_tokens`, `carts`, `cart_items`, `orders`, `order_items`, `payments`, `inventory_movements`, and `coupons`; all `3` pre-existing `products` rows (`id` `2`, `3`, `5`, `category_id = NULL`) remain unchanged.

---

## 8. Remaining Work

- Add `shipments` API module (courier assignment, tracking number, delivery timestamps linked to order status).
- Add admin order detail endpoint (`GET /api/admin/orders/:id`) and search/filter by `order_number`, `customer_id`, or date range.
- Integrate `product_reviews` and `wishlists` modules next if planned.
