# ShopNexa — Database Relationships & ERD

**Database:** `shopnexa_db`  
**Total Foreign Keys:** `16` (all `InnoDB`, all validated with `0` orphan records)

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    categories ||--o{ products : "categorizes (RESTRICT)"
    customers ||--o{ carts : "owns (CASCADE)"
    carts ||--o{ cart_items : "contains (CASCADE)"
    products ||--o{ cart_items : "referenced in (RESTRICT)"
    customers ||--o{ orders : "places (RESTRICT)"
    orders ||--o{ order_items : "contains (CASCADE)"
    products ||--o{ order_items : "snapshot of (RESTRICT)"
    orders ||--o{ payments : "paid by (RESTRICT)"
    orders ||--o{ shipments : "fulfilled by (RESTRICT)"
    customers ||--o{ shipments : "receives (RESTRICT)"
    products ||--o{ inventory_movements : "tracked by (RESTRICT)"
    products ||--o{ product_reviews : "reviewed in (CASCADE)"
    customers ||--o{ product_reviews : "writes (CASCADE)"
    customers ||--o| wishlists : "has (CASCADE)"
    wishlists ||--o{ wishlist_items : "contains (CASCADE)"
    products ||--o{ wishlist_items : "saved in (CASCADE)"
```

> **Standalone Tables:**  
> - `coupons` — referenced by checkout/order business logic (no FK enforced on `orders` yet; can add nullable `coupon_id` in a future migration when coupon application is built).  
> - `schema_migrations` — internal migration tracking ledger.

---

## 2. Foreign Key Matrix

| # | Child Table.Column | Parent Table.Column | Constraint Name | ON DELETE | ON UPDATE | Rationale |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `products.category_id` | `categories.id` | `fk_products_category` | `RESTRICT` | `CASCADE` | Prevent deleting categories that still contain products. |
| 2 | `carts.customer_id` | `customers.id` | `fk_carts_customer` | `CASCADE` | `CASCADE` | Temporary cart belongs solely to customer lifecycle. |
| 3 | `cart_items.cart_id` | `carts.id` | `fk_cart_items_cart` | `CASCADE` | `CASCADE` | Removing a cart removes its line items. |
| 4 | `cart_items.product_id` | `products.id` | `fk_cart_items_product` | `RESTRICT` | `CASCADE` | Prevent deleting products currently held in active carts. |
| 5 | `orders.customer_id` | `customers.id` | `fk_orders_customer` | `RESTRICT` | `CASCADE` | Preserve financial/order history; deactivate customer instead of deleting. |
| 6 | `order_items.order_id` | `orders.id` | `fk_order_items_order` | `CASCADE` | `CASCADE` | Line items cannot exist without parent order. |
| 7 | `order_items.product_id` | `products.id` | `fk_order_items_product` | `RESTRICT` | `CASCADE` | Protect product records referenced by historical orders. |
| 8 | `payments.order_id` | `orders.id` | `fk_payments_order` | `RESTRICT` | `CASCADE` | Prevent deleting orders with payment records. |
| 9 | `shipments.order_id` | `orders.id` | `fk_shipments_order` | `RESTRICT` | `CASCADE` | Prevent deleting orders with shipment records. |
| 10 | `shipments.customer_id` | `customers.id` | `fk_shipments_customer` | `RESTRICT` | `CASCADE` | Preserve shipping recipient audit trail. |
| 11 | `inventory_movements.product_id` | `products.id` | `fk_inventory_movements_product` | `RESTRICT` | `CASCADE` | Preserve immutable stock ledger history. |
| 12 | `product_reviews.product_id` | `products.id` | `fk_product_reviews_product` | `CASCADE` | `CASCADE` | Reviews cannot exist without a product. |
| 13 | `product_reviews.customer_id` | `customers.id` | `fk_product_reviews_customer` | `CASCADE` | `CASCADE` | Deleting a customer cleans up their reviews. |
| 14 | `wishlists.customer_id` | `customers.id` | `fk_wishlists_customer` | `CASCADE` | `CASCADE` | Wishlist belongs to a single customer (`UNIQUE customer_id`). |
| 15 | `wishlist_items.wishlist_id` | `wishlists.id` | `fk_wishlist_items_wishlist` | `CASCADE` | `CASCADE` | Removing a wishlist removes saved items. |
| 16 | `wishlist_items.product_id` | `products.id` | `fk_wishlist_items_product` | `CASCADE` | `CASCADE` | Removing a product drops it from wishlists automatically. |

---

## 3. Referential & Uniqueness Rules Highlights

- **One wishlist per customer:** `uk_wishlists_customer_id (customer_id)`.
- **No duplicate products in same wishlist:** `uk_wishlist_items_wishlist_product (wishlist_id, product_id)`.
- **No duplicate products in same cart:** `uk_cart_items_cart_product (cart_id, product_id)`.
- **One review per customer per product:** `uk_product_reviews_product_customer (product_id, customer_id)`.
- **Unique natural identifiers:** `categories.name`, `categories.slug`, `customers.email`, `orders.order_number`, `coupons.code`, `schema_migrations.migration_name`.
- **Unique nullable gateway/tracking identifiers:** `payments.transaction_id`, `shipments.tracking_number` (MySQL permits multiple `NULL` values while enforcing uniqueness on non-null values).
