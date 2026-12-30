# ShopNexa — Shopping Cart Module Report

**Date:** 2026-12-28  
**Database:** `shopnexa_db` (MySQL `8.0.46`, InnoDB, native parameterized SQL)  
**Architecture:** Route → Auth Middleware → Controller → Validator → Service → Repository → MySQL

---

## 1. Files

- **Routes:** [cart.routes.js](file:///D:/shopnexa/backend/src/routes/cart.routes.js)
- **Controller:** [cart.controller.js](file:///D:/shopnexa/backend/src/controllers/cart.controller.js)
- **Validator:** [cart.validator.js](file:///D:/shopnexa/backend/src/validators/cart.validator.js)
- **Service:** [cart.service.js](file:///D:/shopnexa/backend/src/services/cart.service.js)
- **Repository:** [cart.repository.js](file:///D:/shopnexa/backend/src/repositories/cart.repository.js)
- **Money Helpers:** [money.js](file:///D:/shopnexa/backend/src/utils/money.js) (exact integer-cent math)

---

## 2. API Endpoints (`/api/cart`)

All endpoints require customer authentication (`auth.authenticate`).

| Method | Endpoint | Purpose | Status Codes |
| --- | --- | --- | --- |
| `POST` | `/api/cart/items` | Add product (or increment existing item quantity) | `200`, `400`, `401`, `404`, `409`, `500` |
| `GET` | `/api/cart` | Get authenticated customer's active cart with product details & subtotal | `200`, `401`, `500` |
| `PUT` | `/api/cart/items/:id` | Set cart item quantity (positive integer) | `200`, `400`, `401`, `404`, `409`, `500` |
| `DELETE` | `/api/cart/items/:id` | Remove owned cart item | `200`, `400`, `401`, `404`, `500` |
| `DELETE` | `/api/cart` | Clear all items in active cart | `200`, `401`, `500` |

---

## 3. Business Rules & Concurrency

- **One active cart per customer:** `addCartItemService` locks the customer row (`SELECT id FROM customers WHERE id = ? FOR UPDATE`) inside an InnoDB transaction before querying or creating the active cart.
- **No duplicate products:** Backed by `uk_cart_items_cart_product (cart_id, product_id)` and upsert logic that adds requested quantity to existing quantity.
- **Availability checks:** Validates product exists (`404`), assigned category is `'active'` (`400`), and `stock >= totalRequestedQuantity` (`409`).
- **Server-side pricing only:** Client-supplied `price` or `subtotal` values are ignored; line subtotals and cart subtotal are calculated strictly from live `products.price` using integer-cent math.
- **Response enrichment:** Every cart item includes `product_name`, `unit_price`, `quantity`, `line_subtotal`, `available_stock`, `category_id`, `category_name`, `category_status`, and `is_available`.

---

## 4. Security

- All routes reject unauthenticated calls with `401`.
- Ownership enforced on every query via `JOIN carts c ON c.id = ci.cart_id WHERE c.customer_id = ? AND c.status = 'active'` (prevents IDOR — cross-customer update/delete returns `404`).
- Parameterized SQL only; strict positive integer validation on `product_id`, `cartItemId`, and `quantity`.

---

## 5. Test Results

Verified inside [cart-checkout-orders.test.js](file:///D:/shopnexa/backend/tests/cart-checkout-orders.test.js) (part of `71/71` passing suite):
- Unauthenticated access blocked (`401`)
- Client-supplied price ignored in favor of DB price
- Duplicate product merges quantity cleanly
- Zero/negative quantity (`400`) and insufficient stock (`409`) rejected
- Invalid product rejected (`404`)
- Cross-customer cart item update/delete blocked (`404`)
- Item removal and cart clear verified

---

## 6. Remaining Work

- Optional cart item soft-warning or automatic pruning UI helper when a product is deactivated or drops below cart quantity after being added.
