# ShopNexa — Checkout, Coupon, Inventory & COD Payment Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Migration Added:** [015_add_checkout_idempotency_and_coupon_fields.sql](file:///D:/shopnexa/backend/database/migrations/015_add_checkout_idempotency_and_coupon_fields.sql)

---

## 1. Files

- **Routes:** [checkout.routes.js](file:///D:/shopnexa/backend/src/routes/checkout.routes.js)
- **Controller:** [checkout.controller.js](file:///D:/shopnexa/backend/src/controllers/checkout.controller.js)
- **Service:** [checkout.service.js](file:///D:/shopnexa/backend/src/services/checkout.service.js)
- **Payment Registry:** [payment.service.js](file:///D:/shopnexa/backend/src/services/payments/payment.service.js)
- **Repositories:** [coupons.repository.js](file:///D:/shopnexa/backend/src/repositories/coupons.repository.js), [inventory.repository.js](file:///D:/shopnexa/backend/src/repositories/inventory.repository.js), [payments.repository.js](file:///D:/shopnexa/backend/src/repositories/payments.repository.js)
- **Validator:** [orders.validator.js](file:///D:/shopnexa/backend/src/validators/orders.validator.js)

---

## 2. API Endpoint

| Method | Endpoint | Auth | Headers | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/checkout` | Customer (`authenticate`) | Optional `Idempotency-Key` (max 128 chars) | `201 Created` (or `200 OK` on idempotent replay) | `400`, `401`, `404`, `409`, `500` |

**Accepted body fields:** `shipping_address` (required), `payment_method` (optional, default `'cod'`), `coupon_code` (optional), `notes` (optional). Client-supplied `price`, `subtotal`, `discount`, `shipping_cost`, or `total_amount` are ignored.

---

## 3. Atomic MySQL Transaction Steps

Every checkout executes inside a single InnoDB transaction (`rollback()` on any error; never allows partial checkout):

1. Fast idempotency replay pre-check on `(customer_id, idempotency_key)`.
2. Lock customer row (`SELECT id FROM customers WHERE id = ? FOR UPDATE`) to serialize concurrent checkouts per customer.
3. Re-check idempotency key inside the lock.
4. Lock active cart (`FOR UPDATE`) and load `cart_items` (`FOR UPDATE`); reject empty cart (`400`).
5. Lock all referenced products in **ascending `id` order** (`FOR UPDATE`) to prevent deadlocks.
6. Verify every product exists (`404`), belongs to an `'active'` category (`400`), and has sufficient stock (`409`). Compute `subtotal` in integer cents from DB `products.price`.
7. If `coupon_code` is provided: lock coupon row (`FOR UPDATE`), validate active status, `starts_at`/`expires_at` window (vs `UTC_TIMESTAMP()`), `minimum_order_amount`, and `usage_limit`. Compute percentage (capped by `maximum_discount`) or fixed discount (never exceeding subtotal). Atomically increment `used_count` (`WHERE id = ? AND status = 'active' AND (usage_limit IS NULL OR used_count < usage_limit)`).
8. Compute server-side shipping cost:
   - Configurable via `FREE_SHIPPING_THRESHOLD` (default `5000.00`) and `STANDARD_SHIPPING_COST` (default `60.00`).
   - Free when `subtotal - discount >= FREE_SHIPPING_THRESHOLD`.
9. Create `orders` row with unique `order_number` (`SNX-<12-hex>`), coupon snapshot (`coupon_id`, `coupon_code`), and `idempotency_key`.
10. For each item: insert `order_items` snapshot (`product_name`, `unit_price`, `quantity`, `subtotal`), deduct stock atomically (`UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`, requiring `affectedRows === 1`), and insert `sale` record in `inventory_movements`.
11. If `total_amount > 0`, invoke `initiatePaymentInTransaction` (currently `cod` only → `payment_status = 'pending'`, `paid_at = NULL`).
12. Clear `cart_items` and `COMMIT`.

---

## 4. Schema Changes (`015_add_checkout_idempotency_and_coupon_fields.sql`)

- `orders`: added `coupon_id` (FK → `coupons.id`), `coupon_code`, `idempotency_key`, `idx_orders_coupon_id`, and `uk_orders_customer_idempotency (customer_id, idempotency_key)`.
- `inventory_movements`: added `uk_inventory_movements_unique_ref (product_id, movement_type, reference_type, reference_id)` to block duplicate `sale`/`return` entries atomically at the DB level.

---

## 5. Payment Architecture

[payment.service.js](file:///D:/shopnexa/backend/src/services/payments/payment.service.js) uses a handler registry (`PAYMENT_HANDLERS = { cod: createCodPayment }`):
- Only **COD (Cash on Delivery)** is active (`payment_status = 'pending'`, no fake payment success, no card/CVV storage).
- Future gateway adapters (`bkash`, `nagad`, `sslcommerz`, `stripe`) can be registered without modifying checkout transaction logic.

---

## 6. Security & Concurrency

- **Idempotency:** Duplicate requests with the same `Idempotency-Key` return `200 OK` with `idempotentReplay: true` and the original order — backed by `uk_orders_customer_idempotency`.
- **Oversell prevention:** `SELECT ... FOR UPDATE` in ascending `product_id` order + conditional `UPDATE ... WHERE stock >= ?`.
- **Coupon race prevention:** `SELECT ... FOR UPDATE` + conditional `UPDATE ... WHERE used_count < usage_limit`.
- **Tampering prevention:** Prices, discounts, shipping costs, and totals are calculated strictly on the server.
- **Note on coupon cancellation:** `coupons.used_count` is intentionally not decremented on order cancellation to prevent coupon reuse abuse after order placement.

---

## 7. Test Results

Verified inside [cart-checkout-orders.test.js](file:///D:/shopnexa/backend/tests/cart-checkout-orders.test.js) (part of `71/71` passing suite):
- Empty cart rejection (`400`)
- Inactive category at checkout time rolls back (`400`, stock untouched)
- Invalid & expired coupon rejections (`400`)
- Valid checkout with percentage coupon cap (`max_discount`), server shipping cost, COD payment record, stock deduction, cart clear, and ignored client totals
- Duplicate checkout with same `Idempotency-Key` returns `200` replay
- Coupon usage limit enforced (`409`)
- Concurrent checkout race test (`stock = 3`, two simultaneous `qty = 2` orders via `Promise.all`): exactly `[201, 409]`, final stock `1` (no oversell!)

---

## 8. Remaining Work

- Add admin CRUD endpoints for managing `coupons` and shipments.
- Implement real gateway adapters (`bkash`, `nagad`, `sslcommerz`, `stripe`) and signed webhook verification when ready.
