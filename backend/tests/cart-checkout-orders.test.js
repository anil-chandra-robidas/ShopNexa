import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import pool from "../src/config/database.js";

const runId = Date.now();
const strongPassword = "Str0ng!Password123";
const adminEmail = `cc.admin.${runId}@shopnexa.test`;
const custAEmail = `cc.custa.${runId}@shopnexa.test`;
const custBEmail = `cc.custb.${runId}@shopnexa.test`;

let server;
let baseUrl;
let baselineProducts = [];

const createdUserIds = [];
const createdCategoryIds = [];
const createdProductIds = [];
const createdCouponIds = [];
const createdOrderIds = [];

const req = async (
  path,
  { method = "GET", token = null, body = undefined, headers = {} } = {},
) => {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) finalHeaders["Content-Type"] = "application/json";

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  return { status: res.status, body: json };
};

const registerAndLogin = async (name, email, makeAdmin = false) => {
  const reg = await req("/api/auth/register", {
    method: "POST",
    body: { name, email, password: strongPassword },
  });
  assert.equal(reg.status, 201);
  const userId = reg.body.data.id;
  createdUserIds.push(userId);

  if (makeAdmin) {
    await pool.query("UPDATE customers SET role = 'admin' WHERE id = ?", [
      userId,
    ]);
  }

  const login = await req("/api/auth/login", {
    method: "POST",
    body: { email, password: strongPassword },
  });
  assert.equal(login.status, 200);
  return { userId, token: login.body.data.token };
};

before(async () => {
  const [rows] = await pool.query(
    "SELECT id, name, price, stock, category_id FROM products ORDER BY id",
  );
  baselineProducts = rows;

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  // Delete in FK-safe order
  if (createdOrderIds.length > 0) {
    await pool.query(
      "DELETE FROM inventory_movements WHERE reference_type = 'order' AND reference_id IN (?)",
      [createdOrderIds],
    );
    await pool.query("DELETE FROM payments WHERE order_id IN (?)", [
      createdOrderIds,
    ]);
    await pool.query("DELETE FROM orders WHERE id IN (?)", [createdOrderIds]);
  }
  if (createdUserIds.length > 0) {
    // Also clean any orders created by test users in case a test asserted mid-way
    const [extraOrders] = await pool.query(
      "SELECT id FROM orders WHERE customer_id IN (?)",
      [createdUserIds],
    );
    if (extraOrders.length > 0) {
      const ids = extraOrders.map((o) => o.id);
      await pool.query(
        "DELETE FROM inventory_movements WHERE reference_type = 'order' AND reference_id IN (?)",
        [ids],
      );
      await pool.query("DELETE FROM payments WHERE order_id IN (?)", [ids]);
      await pool.query("DELETE FROM orders WHERE id IN (?)", [ids]);
    }
    await pool.query("DELETE FROM revoked_tokens WHERE customer_id IN (?)", [
      createdUserIds,
    ]);
    await pool.query("DELETE FROM carts WHERE customer_id IN (?)", [
      createdUserIds,
    ]);
    await pool.query("DELETE FROM customers WHERE id IN (?)", [createdUserIds]);
  }
  if (createdCouponIds.length > 0) {
    await pool.query("DELETE FROM coupons WHERE id IN (?)", [createdCouponIds]);
  }
  if (createdProductIds.length > 0) {
    await pool.query("DELETE FROM products WHERE id IN (?)", [createdProductIds]);
  }
  if (createdCategoryIds.length > 0) {
    await pool.query("DELETE FROM categories WHERE id IN (?)", [createdCategoryIds]);
  }

  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

describe("ShopNexa Cart, Checkout, Order, Inventory & Coupon Suite", () => {
  let adminToken;
  let custAToken;
  let custBToken;
  let activeCatId;
  let inactiveCatId;
  let prodMainId;
  let prodRaceId;
  let prodInactiveCatId;
  let cartItemId;
  let orderAId;

  let pctCouponCode;
  let expiredCouponCode;
  let limitedCouponCode;

  before(async () => {
    const admin = await registerAndLogin("CC Admin", adminEmail, true);
    const custA = await registerAndLogin("Customer A", custAEmail);
    const custB = await registerAndLogin("Customer B", custBEmail);
    adminToken = admin.token;
    custAToken = custA.token;
    custBToken = custB.token;

    // Categories
    const c1 = await req("/api/categories", {
      method: "POST",
      token: adminToken,
      body: { name: `CC Active Cat ${runId}`, status: "active" },
    });
    const c2 = await req("/api/categories", {
      method: "POST",
      token: adminToken,
      body: { name: `CC Inactive Cat ${runId}`, status: "active" },
    });
    activeCatId = c1.body.categoryId;
    inactiveCatId = c2.body.categoryId;
    createdCategoryIds.push(activeCatId, inactiveCatId);

    // Products
    const p1 = await req("/api/products", {
      method: "POST",
      token: adminToken,
      body: {
        name: `CC Keyboard ${runId}`,
        price: 1000,
        stock: 10,
        category_id: activeCatId,
      },
    });
    const p2 = await req("/api/products", {
      method: "POST",
      token: adminToken,
      body: {
        name: `CC Limited Item ${runId}`,
        price: 500,
        stock: 3,
        category_id: activeCatId,
      },
    });
    const p3 = await req("/api/products", {
      method: "POST",
      token: adminToken,
      body: {
        name: `CC WillDeactivate ${runId}`,
        price: 250,
        stock: 5,
        category_id: inactiveCatId,
      },
    });
    prodMainId = p1.body.productId;
    prodRaceId = p2.body.productId;
    prodInactiveCatId = p3.body.productId;
    createdProductIds.push(prodMainId, prodRaceId, prodInactiveCatId);

    // Coupons (UTC timestamps)
    pctCouponCode = `SAVE10_${runId}`;
    expiredCouponCode = `EXP_${runId}`;
    limitedCouponCode = `LIM1_${runId}`;

    const [cp1] = await pool.query(
      `INSERT INTO coupons (code, discount_type, discount_value, minimum_order_amount, maximum_discount, status)
       VALUES (?, 'percentage', 10.00, 1000.00, 150.00, 'active')`,
      [pctCouponCode],
    );
    const [cp2] = await pool.query(
      `INSERT INTO coupons (code, discount_type, discount_value, starts_at, expires_at, status)
       VALUES (?, 'fixed', 50.00, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 10 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), 'active')`,
      [expiredCouponCode],
    );
    const [cp3] = await pool.query(
      `INSERT INTO coupons (code, discount_type, discount_value, usage_limit, used_count, status)
       VALUES (?, 'fixed', 100.00, 1, 0, 'active')`,
      [limitedCouponCode],
    );
    createdCouponIds.push(cp1.insertId, cp2.insertId, cp3.insertId);
  });

  describe("Shopping Cart Tests", () => {
    it("blocks unauthenticated access to cart endpoints (401)", async () => {
      assert.equal((await req("/api/cart")).status, 401);
      assert.equal(
        (
          await req("/api/cart/items", {
            method: "POST",
            body: { product_id: prodMainId, quantity: 1 },
          })
        ).status,
        401,
      );
    });

    it("adds item using DB price (ignoring client-supplied price)", async () => {
      const res = await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodMainId, quantity: 1, price: 0.01 },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.items.length, 1);
      assert.equal(res.body.data.items[0].unit_price, 1000);
      assert.equal(res.body.data.subtotal, 1000);
      cartItemId = res.body.data.items[0].id;
    });

    it("prevents duplicate cart items by updating quantity", async () => {
      const res = await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodMainId, quantity: 2 },
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.data.items.length, 1);
      assert.equal(res.body.data.items[0].quantity, 3);
      assert.equal(res.body.data.subtotal, 3000);
    });

    it("updates quantity and rejects negative/zero quantity or insufficient stock", async () => {
      const badQty = await req(`/api/cart/items/${cartItemId}`, {
        method: "PUT",
        token: custAToken,
        body: { quantity: 0 },
      });
      assert.equal(badQty.status, 400);

      const tooMany = await req(`/api/cart/items/${cartItemId}`, {
        method: "PUT",
        token: custAToken,
        body: { quantity: 999 },
      });
      assert.equal(tooMany.status, 409);

      const ok = await req(`/api/cart/items/${cartItemId}`, {
        method: "PUT",
        token: custAToken,
        body: { quantity: 2 },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.data.subtotal, 2000);
    });

    it("rejects invalid product (404)", async () => {
      const res = await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: 999999999, quantity: 1 },
      });
      assert.equal(res.status, 404);
    });

    it("prevents cross-customer cart item access (IDOR -> 404)", async () => {
      const upd = await req(`/api/cart/items/${cartItemId}`, {
        method: "PUT",
        token: custBToken,
        body: { quantity: 1 },
      });
      assert.equal(upd.status, 404);

      const del = await req(`/api/cart/items/${cartItemId}`, {
        method: "DELETE",
        token: custBToken,
      });
      assert.equal(del.status, 404);
    });

    it("removes item and clears cart", async () => {
      const del = await req(`/api/cart/items/${cartItemId}`, {
        method: "DELETE",
        token: custAToken,
      });
      assert.equal(del.status, 200);
      assert.equal(del.body.data.items.length, 0);

      await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodMainId, quantity: 1 },
      });
      const cleared = await req("/api/cart", {
        method: "DELETE",
        token: custAToken,
      });
      assert.equal(cleared.status, 200);
      assert.equal(cleared.body.data.items.length, 0);
      assert.equal(cleared.body.data.subtotal, 0);
    });
  });

  describe("Checkout, Coupon, Idempotency & Concurrency Tests", () => {
    it("rejects checkout on empty cart (400)", async () => {
      const res = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        body: { shipping_address: "Dhaka, Bangladesh" },
      });
      assert.equal(res.status, 400);
    });

    it("rejects checkout when product category becomes inactive and rolls back", async () => {
      await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodInactiveCatId, quantity: 1 },
      });

      // Now deactivate its category
      await req(`/api/categories/${inactiveCatId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { status: "inactive" },
      });

      const res = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        body: { shipping_address: "Dhaka" },
      });
      assert.equal(res.status, 400);

      // Stock untouched
      const [[p]] = await pool.query("SELECT stock FROM products WHERE id = ?", [
        prodInactiveCatId,
      ]);
      assert.equal(p.stock, 5);

      await req("/api/cart", { method: "DELETE", token: custAToken });
    });

    it("rejects invalid and expired coupons without creating order", async () => {
      await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodMainId, quantity: 2 }, // subtotal 2000
      });

      const invalid = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        body: {
          shipping_address: "Dhaka",
          coupon_code: "NO_SUCH_COUPON",
        },
      });
      assert.equal(invalid.status, 400);

      const expired = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        body: {
          shipping_address: "Dhaka",
          coupon_code: expiredCouponCode,
        },
      });
      assert.equal(expired.status, 400);
    });

    it("completes valid checkout with percentage coupon cap, shipping, COD payment, stock deduction & idempotency", async () => {
      const idemKey = `idem-${runId}-1`;
      // Cart has 2 x 1000 = 2000; 10% = 200 capped at max_discount = 150 -> discounted = 1850 + shipping 60 = 1910
      const res = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        headers: { "Idempotency-Key": idemKey },
        body: {
          shipping_address: "House 10, Road 5, Dhaka",
          coupon_code: pctCouponCode,
          notes: "Call on arrival",
          total_amount: 1, // Must be ignored
          discount: 9999, // Must be ignored
        },
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.idempotentReplay, false);
      assert.equal(res.body.data.subtotal, 2000);
      assert.equal(res.body.data.discount, 150);
      assert.equal(res.body.data.shipping_cost, 60);
      assert.equal(res.body.data.total_amount, 1910);
      assert.equal(res.body.data.order_status, "pending");
      assert.equal(res.body.data.payment_status, "pending");
      assert.equal(res.body.data.payments[0].payment_method, "cod");
      assert.equal(res.body.data.payments[0].payment_status, "pending");
      assert.equal(res.body.data.items[0].product_name, `CC Keyboard ${runId}`);
      assert.equal(res.body.data.items[0].unit_price, 1000);

      orderAId = res.body.data.id;
      createdOrderIds.push(orderAId);

      // Cart cleared
      const cartAfter = await req("/api/cart", { token: custAToken });
      assert.equal(cartAfter.body.data.items.length, 0);

      // Stock deducted (10 -> 8)
      const [[p]] = await pool.query("SELECT stock FROM products WHERE id = ?", [
        prodMainId,
      ]);
      assert.equal(p.stock, 8);

      // Duplicate checkout with same Idempotency-Key returns same order (200 replay)
      const replay = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        headers: { "Idempotency-Key": idemKey },
        body: {
          shipping_address: "House 10, Road 5, Dhaka",
        },
      });
      assert.equal(replay.status, 200);
      assert.equal(replay.body.idempotentReplay, true);
      assert.equal(replay.body.data.id, orderAId);
    });

    it("enforces coupon usage limit", async () => {
      await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodMainId, quantity: 1 },
      });

      const first = await req("/api/checkout", {
        method: "POST",
        token: custAToken,
        body: {
          shipping_address: "Dhaka",
          coupon_code: limitedCouponCode,
        },
      });
      assert.equal(first.status, 201);
      createdOrderIds.push(first.body.data.id);

      await req("/api/cart/items", {
        method: "POST",
        token: custBToken,
        body: { product_id: prodMainId, quantity: 1 },
      });

      const second = await req("/api/checkout", {
        method: "POST",
        token: custBToken,
        body: {
          shipping_address: "Dhaka",
          coupon_code: limitedCouponCode,
        },
      });
      assert.equal(second.status, 409);

      await req("/api/cart", { method: "DELETE", token: custBToken });
    });

    it("prevents overselling under concurrent stock deduction (stock=3, 2x qty=2)", async () => {
      await req("/api/cart/items", {
        method: "POST",
        token: custAToken,
        body: { product_id: prodRaceId, quantity: 2 },
      });
      await req("/api/cart/items", {
        method: "POST",
        token: custBToken,
        body: { product_id: prodRaceId, quantity: 2 },
      });

      const [r1, r2] = await Promise.all([
        req("/api/checkout", {
          method: "POST",
          token: custAToken,
          body: { shipping_address: "Cust A Address" },
        }),
        req("/api/checkout", {
          method: "POST",
          token: custBToken,
          body: { shipping_address: "Cust B Address" },
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);

      for (const r of [r1, r2]) {
        if (r.status === 201) {
          createdOrderIds.push(r.body.data.id);
        }
      }

      const [[p]] = await pool.query("SELECT stock FROM products WHERE id = ?", [
        prodRaceId,
      ]);
      assert.equal(p.stock, 1);

      await req("/api/cart", { method: "DELETE", token: custAToken });
      await req("/api/cart", { method: "DELETE", token: custBToken });
    });
  });

  describe("Order Management, Snapshots, Transitions & Stock Restoration", () => {
    it("isolates customer order listing and order details (IDOR -> 404)", async () => {
      const listA = await req("/api/orders", { token: custAToken });
      assert.equal(listA.status, 200);
      assert.ok(listA.body.data.some((o) => o.id === orderAId));

      const detailB = await req(`/api/orders/${orderAId}`, {
        token: custBToken,
      });
      assert.equal(detailB.status, 404);

      const cancelB = await req(`/api/orders/${orderAId}/cancel`, {
        method: "POST",
        token: custBToken,
      });
      assert.equal(cancelB.status, 404);
    });

    it("preserves historical order item snapshots after product name/price change", async () => {
      await req(`/api/products/${prodMainId}`, {
        method: "PUT",
        token: adminToken,
        body: {
          name: `CC Keyboard Renamed ${runId}`,
          price: 9999,
          stock: 7,
          category_id: activeCatId,
        },
      });

      const order = await req(`/api/orders/${orderAId}`, {
        token: custAToken,
      });
      assert.equal(order.status, 200);
      assert.equal(order.body.data.items[0].product_name, `CC Keyboard ${runId}`);
      assert.equal(order.body.data.items[0].unit_price, 1000);
    });

    it("protects admin order endpoints and enforces valid status transitions", async () => {
      assert.equal((await req("/api/admin/orders")).status, 401);
      assert.equal(
        (await req("/api/admin/orders", { token: custAToken })).status,
        403,
      );

      const adminList = await req("/api/admin/orders", { token: adminToken });
      assert.equal(adminList.status, 200);
      assert.ok(adminList.body.data.some((o) => o.id === orderAId));

      // Invalid transition: pending -> delivered
      const bad = await req(`/api/admin/orders/${orderAId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { order_status: "delivered" },
      });
      assert.equal(bad.status, 409);

      // Valid transition: pending -> confirmed -> processing -> shipped -> delivered
      for (const next of ["confirmed", "processing", "shipped", "delivered"]) {
        const ok = await req(`/api/admin/orders/${orderAId}/status`, {
          method: "PATCH",
          token: adminToken,
          body: { order_status: next },
        });
        assert.equal(ok.status, 200);
        assert.equal(ok.body.data.order_status, next);
      }

      // Customer cannot cancel delivered order
      const cancelDelivered = await req(`/api/orders/${orderAId}/cancel`, {
        method: "POST",
        token: custAToken,
      });
      assert.equal(cancelDelivered.status, 409);
    });

    it("cancels pending order, restores stock once, and blocks duplicate cancellation", async () => {
      // Find a pending order created during coupon limit test
      const [rows] = await pool.query(
        "SELECT id, product_id, quantity FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE customer_id = ? AND order_status = 'pending') LIMIT 1",
        [createdUserIds[1]],
      );
      assert.equal(rows.length > 0, true);
      const pendingOrder = await pool.query(
        "SELECT id FROM orders WHERE customer_id = ? AND order_status = 'pending' LIMIT 1",
        [createdUserIds[1]],
      );
      const cancelOrderId = pendingOrder[0][0].id;
      const [orderItems] = await pool.query(
        "SELECT product_id, quantity FROM order_items WHERE order_id = ?",
        [cancelOrderId],
      );
      const targetProdId = orderItems[0].product_id;
      const qty = orderItems[0].quantity;

      const [[beforeStock]] = await pool.query(
        "SELECT stock FROM products WHERE id = ?",
        [targetProdId],
      );

      const cancelled = await req(`/api/orders/${cancelOrderId}/cancel`, {
        method: "POST",
        token: custAToken,
      });
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.data.order_status, "cancelled");
      assert.equal(cancelled.body.data.payments[0].payment_status, "cancelled");

      const [[afterStock]] = await pool.query(
        "SELECT stock FROM products WHERE id = ?",
        [targetProdId],
      );
      assert.equal(afterStock.stock, beforeStock.stock + qty);

      // Duplicate cancel rejected with 409, stock NOT restored twice
      const secondCancel = await req(`/api/orders/${cancelOrderId}/cancel`, {
        method: "POST",
        token: custAToken,
      });
      assert.equal(secondCancel.status, 409);

      const [[finalStock]] = await pool.query(
        "SELECT stock FROM products WHERE id = ?",
        [targetProdId],
      );
      assert.equal(finalStock.stock, beforeStock.stock + qty);
    });

    it("preserves baseline existing products intact", async () => {
      const [current] = await pool.query(
        "SELECT id, name, price, stock, category_id FROM products WHERE id IN (?) ORDER BY id",
        [baselineProducts.map((p) => p.id)],
      );
      assert.deepEqual(current, baselineProducts);
    });
  });
});
