import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { createDefaultRateLimiters, createRateLimiter } from "../src/middleware/rateLimit.middleware.js";
import pool from "../src/config/database.js";

const runId = Date.now();
const strongPassword = "Str0ng!Password123";
const adminEmail = `fin.admin.${runId}@shopnexa.test`;
const custAEmail = `fin.custa.${runId}@shopnexa.test`;
const custBEmail = `fin.custb.${runId}@shopnexa.test`;

let server;
let baseUrl;
let baselineProducts = [];
let baselineMetrics;

const createdUserIds = [];
const createdCategoryIds = [];
const createdProductIds = [];
const createdCouponIds = [];
const createdOrderIds = [];
const createdShipmentIds = [];

const requestJson = async (
  url,
  path,
  { method = "GET", token = null, body = undefined, headers = {}, rawBody = undefined } = {},
) => {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (rawBody !== undefined) {
    if (!finalHeaders["Content-Type"]) {
      finalHeaders["Content-Type"] = "application/json";
    }
  } else if (body !== undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(`${url}${path}`, {
    method,
    headers: finalHeaders,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });

  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  return { status: res.status, headers: res.headers, body: json };
};

const req = (path, opts) => requestJson(baseUrl, path, opts);

const registerAndLogin = async (name, email, makeAdmin = false) => {
  const reg = await req("/api/auth/register", {
    method: "POST",
    body: { name, email, password: strongPassword },
  });
  assert.equal(reg.status, 201);
  const userId = reg.body.data.id;
  createdUserIds.push(userId);

  if (makeAdmin) {
    await pool.query("UPDATE customers SET role = 'admin' WHERE id = ?", [userId]);
  }

  const login = await req("/api/auth/login", {
    method: "POST",
    body: { email, password: strongPassword },
  });
  assert.equal(login.status, 200);
  return { userId, token: login.body.data.token };
};

const placeOrder = async (token, productId, qty = 1, couponCode = null) => {
  const add = await req("/api/cart/items", {
    method: "POST",
    token,
    body: { product_id: productId, quantity: qty },
  });
  assert.equal(add.status, 200);

  const payload = { shipping_address: "Test Address, Dhaka" };
  if (couponCode) payload.coupon_code = couponCode;

  const checkout = await req("/api/checkout", {
    method: "POST",
    token,
    body: payload,
  });
  assert.equal(checkout.status, 201);
  createdOrderIds.push(checkout.body.data.id);
  return checkout.body.data;
};

before(async () => {
  const [rows] = await pool.query(
    "SELECT id, name, price, stock, category_id FROM products ORDER BY id",
  );
  baselineProducts = rows;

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
  // Delete in FK-safe order
  if (createdShipmentIds.length > 0) {
    await pool.query("DELETE FROM shipments WHERE id IN (?)", [createdShipmentIds]);
  }
  if (createdOrderIds.length > 0) {
    await pool.query("DELETE FROM shipments WHERE order_id IN (?)", [createdOrderIds]);
    await pool.query(
      "DELETE FROM inventory_movements WHERE reference_type = 'order' AND reference_id IN (?)",
      [createdOrderIds],
    );
    await pool.query("DELETE FROM payments WHERE order_id IN (?)", [createdOrderIds]);
    await pool.query("DELETE FROM orders WHERE id IN (?)", [createdOrderIds]);
  }
  if (createdUserIds.length > 0) {
    const [extraOrders] = await pool.query(
      "SELECT id FROM orders WHERE customer_id IN (?)",
      [createdUserIds],
    );
    if (extraOrders.length > 0) {
      const ids = extraOrders.map((o) => o.id);
      await pool.query("DELETE FROM shipments WHERE order_id IN (?)", [ids]);
      await pool.query(
        "DELETE FROM inventory_movements WHERE reference_type = 'order' AND reference_id IN (?)",
        [ids],
      );
      await pool.query("DELETE FROM payments WHERE order_id IN (?)", [ids]);
      await pool.query("DELETE FROM orders WHERE id IN (?)", [ids]);
    }
    await pool.query("DELETE FROM revoked_tokens WHERE customer_id IN (?)", [createdUserIds]);
    await pool.query("DELETE FROM carts WHERE customer_id IN (?)", [createdUserIds]);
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

describe("ShopNexa Finalization Suite (Coupons, Shipments, Dashboard, Rate Limits, Security)", () => {
  let adminToken;
  let custAToken;
  let custAId;
  let custBToken;
  let custBId;
  let catId;
  let prodNormalId;
  let prodLowStockId;

  let pctCouponId;
  let pctCouponCode;
  let fixedCouponId;
  let fixedCouponCode;

  let orderDeliveredCod;
  let orderPaidConfirmed;
  let orderPending;
  let orderCancelled;
  let orderRaceShipment;
  let primaryShipmentId;

  before(async () => {
    const admin = await registerAndLogin("Fin Admin", adminEmail, true);
    const custA = await registerAndLogin("Fin Cust A", custAEmail);
    const custB = await registerAndLogin("Fin Cust B", custBEmail);
    adminToken = admin.token;
    custAToken = custA.token;
    custAId = custA.userId;
    custBToken = custB.token;
    custBId = custB.userId;

    // Capture baseline dashboard metrics right after creating admin & 2 customers
    const dash = await req("/api/admin/dashboard/summary", { token: adminToken });
    assert.equal(dash.status, 200);
    baselineMetrics = dash.body.data;

    const cat = await req("/api/categories", {
      method: "POST",
      token: adminToken,
      body: { name: `Fin Cat ${runId}`, status: "active" },
    });
    assert.equal(cat.status, 201);
    catId = cat.body.categoryId;
    createdCategoryIds.push(catId);

    const p1 = await req("/api/products", {
      method: "POST",
      token: adminToken,
      body: { name: `Fin Phone ${runId}`, price: 1000, stock: 50, category_id: catId },
    });
    const p2 = await req("/api/products", {
      method: "POST",
      token: adminToken,
      body: { name: `Fin LowStock ${runId}`, price: 200, stock: 2, category_id: catId },
    });
    prodNormalId = p1.body.productId;
    prodLowStockId = p2.body.productId;
    createdProductIds.push(prodNormalId, prodLowStockId);
  });

  describe("Task 1 — Admin Coupon Management", () => {
    it("blocks anonymous (401) and customer (403) on all admin coupon endpoints", async () => {
      for (const [method, path, body] of [
        ["POST", "/api/admin/coupons", { code: "NOPE", discount_type: "fixed", discount_value: 10 }],
        ["GET", "/api/admin/coupons", undefined],
        ["GET", "/api/admin/coupons/1", undefined],
        ["PUT", "/api/admin/coupons/1", { status: "inactive" }],
        ["PATCH", "/api/admin/coupons/1/status", { status: "inactive" }],
        ["DELETE", "/api/admin/coupons/1", undefined],
      ]) {
        assert.equal((await req(path, { method, body })).status, 401, `${method} ${path} anon`);
        assert.equal(
          (await req(path, { method, token: custAToken, body })).status,
          403,
          `${method} ${path} customer`,
        );
      }
    });

    it("creates percentage and fixed coupons with normalized uppercase codes", async () => {
      pctCouponCode = `PCT20_${runId}`;
      const res1 = await req("/api/admin/coupons", {
        method: "POST",
        token: adminToken,
        body: {
          code: pctCouponCode.toLowerCase(),
          discount_type: "percentage",
          discount_value: 20,
          minimum_order_amount: 500,
          maximum_discount: 300,
          starts_at: "2026-01-01T10:00:00Z",
          expires_at: "2027-12-31T12:00:00Z",
          usage_limit: 5,
          status: "active",
        },
      });
      assert.equal(res1.status, 201);
      assert.equal(res1.body.data.code, pctCouponCode);
      assert.equal(res1.body.data.discount_value, 20);
      assert.equal(res1.body.data.maximum_discount, 300);
      pctCouponId = res1.body.couponId;
      createdCouponIds.push(pctCouponId);

      fixedCouponCode = `FIX50_${runId}`;
      const res2 = await req("/api/admin/coupons", {
        method: "POST",
        token: adminToken,
        body: {
          code: fixedCouponCode,
          discount_type: "fixed",
          discount_value: 50.5,
          minimum_order_amount: 100,
          maximum_discount: "",
        },
      });
      assert.equal(res2.status, 201);
      assert.equal(res2.body.data.discount_value, 50.5);
      assert.equal(res2.body.data.maximum_discount, null);
      fixedCouponId = res2.body.couponId;
      createdCouponIds.push(fixedCouponId);
    });

    it("rejects duplicate coupon code (409) and invalid inputs (400)", async () => {
      const dup = await req("/api/admin/coupons", {
        method: "POST",
        token: adminToken,
        body: { code: pctCouponCode, discount_type: "fixed", discount_value: 10 },
      });
      assert.equal(dup.status, 409);

      const badPayloads = [
        { code: "PCT_OVER", discount_type: "percentage", discount_value: 150 },
        { code: "NEG", discount_type: "fixed", discount_value: -10 },
        { code: "BAD CHARS!", discount_type: "fixed", discount_value: 10 },
        { code: "DEC3", discount_type: "fixed", discount_value: 10.123 },
        { code: "HUGE", discount_type: "fixed", discount_value: 1e12 },
        {
          code: "BAD_WINDOW",
          discount_type: "fixed",
          discount_value: 10,
          starts_at: "2027-01-01T00:00:00Z",
          expires_at: "2026-01-01T00:00:00Z",
        },
        {
          code: "BAD_DATE",
          discount_type: "fixed",
          discount_value: 10,
          starts_at: "not-a-date",
        },
        {
          code: "WEIRD_DATE",
          discount_type: "fixed",
          discount_value: 10,
          starts_at: "12345",
        },
        { code: "BAD_LIMIT", discount_type: "fixed", discount_value: 10, usage_limit: 0 },
        { code: "BAD_STATUS", discount_type: "fixed", discount_value: 10, status: "archived" },
      ];

      for (const payload of badPayloads) {
        const r = await req("/api/admin/coupons", {
          method: "POST",
          token: adminToken,
          body: payload,
        });
        assert.equal(r.status, 400, `Expected 400 for ${payload.code}`);
      }
    });

    it("lists, searches (SQLi & wildcard safe), filters, and fetches coupons", async () => {
      const list = await req(`/api/admin/coupons?search=${runId}&status=active&page=1&limit=10`, {
        token: adminToken,
      });
      assert.equal(list.status, 200);
      assert.equal(list.body.data.length, 2);
      assert.equal(list.body.pagination.total, 2);

      // SQL injection & LIKE wildcard safety
      const sqli = await req(
        `/api/admin/coupons?search=${encodeURIComponent("' OR 1=1 --")}`,
        { token: adminToken },
      );
      assert.equal(sqli.status, 200);
      assert.equal(sqli.body.data.length, 0);

      const wildcard = await req(
        `/api/admin/coupons?search=${encodeURIComponent("%")}`,
        { token: adminToken },
      );
      assert.equal(wildcard.status, 200);
      assert.equal(wildcard.body.data.length, 0);

      const single = await req(`/api/admin/coupons/${pctCouponId}`, { token: adminToken });
      assert.equal(single.status, 200);
      assert.equal(single.body.data.id, pctCouponId);

      assert.equal(
        (await req("/api/admin/coupons/abc", { token: adminToken })).status,
        400,
      );
      assert.equal(
        (await req("/api/admin/coupons/999999999", { token: adminToken })).status,
        404,
      );
    });

    it("updates coupon fields and validates merged constraints across UTC DB roundtrip", async () => {
      // Triggers UTC check: starts_at is 2026-01-01T10:00:00Z, expires_at 2026-01-01T08:00:00Z must be 400 (NOT 500!)
      const badDateUpdate = await req(`/api/admin/coupons/${pctCouponId}`, {
        method: "PUT",
        token: adminToken,
        body: { expires_at: "2026-01-01T08:00:00Z" },
      });
      assert.equal(badDateUpdate.status, 400);

      const dupCodeUpdate = await req(`/api/admin/coupons/${fixedCouponId}`, {
        method: "PUT",
        token: adminToken,
        body: { code: pctCouponCode },
      });
      assert.equal(dupCodeUpdate.status, 409);

      const badPctType = await req(`/api/admin/coupons/${pctCouponId}`, {
        method: "PUT",
        token: adminToken,
        body: { discount_value: 120 },
      });
      assert.equal(badPctType.status, 400);

      const okUpdate = await req(`/api/admin/coupons/${fixedCouponId}`, {
        method: "PUT",
        token: adminToken,
        body: { discount_value: 75, usage_limit: 10 },
      });
      assert.equal(okUpdate.status, 200);
      assert.equal(okUpdate.body.changed, true);
      assert.equal(okUpdate.body.data.discount_value, 75);

      const patchStatus = await req(`/api/admin/coupons/${fixedCouponId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { status: "inactive" },
      });
      assert.equal(patchStatus.status, 200);
      assert.equal(patchStatus.body.data.status, "inactive");

      const reactivate = await req(`/api/admin/coupons/${fixedCouponId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { status: "active" },
      });
      assert.equal(reactivate.status, 200);
    });

    it("enforces safe deletion (allows unused, blocks used coupon with 409)", async () => {
      // Create and delete an unused coupon
      const temp = await req("/api/admin/coupons", {
        method: "POST",
        token: adminToken,
        body: { code: `TMP_${runId}`, discount_type: "fixed", discount_value: 20 },
      });
      assert.equal(temp.status, 201);
      const tempId = temp.body.couponId;

      const delOk = await req(`/api/admin/coupons/${tempId}`, {
        method: "DELETE",
        token: adminToken,
      });
      assert.equal(delOk.status, 200);
      assert.equal(delOk.body.deletedCouponId, tempId);
      assert.equal(
        (await req(`/api/admin/coupons/${tempId}`, { token: adminToken })).status,
        404,
      );

      // Use pctCoupon on a real order -> subtotal 1000, 20% = 200 -> 800 + 60 shipping = 860
      orderDeliveredCod = await placeOrder(custAToken, prodNormalId, 1, pctCouponCode);
      assert.equal(orderDeliveredCod.discount, 200);
      assert.equal(orderDeliveredCod.total_amount, 860);

      // Cannot lower usage_limit below used_count (1)
      const lowerLimit = await req(`/api/admin/coupons/${pctCouponId}`, {
        method: "PUT",
        token: adminToken,
        body: { usage_limit: 0 },
      });
      assert.equal(lowerLimit.status, 400);

      // Cannot delete used coupon (409)
      const delUsed = await req(`/api/admin/coupons/${pctCouponId}`, {
        method: "DELETE",
        token: adminToken,
      });
      assert.equal(delUsed.status, 409);
    });
  });

  describe("Task 2 — Admin Shipment Management", () => {
    it("blocks anonymous (401) and customer (403) on all admin shipment endpoints", async () => {
      for (const [method, path, body] of [
        ["POST", "/api/admin/shipments", { order_id: 1 }],
        ["GET", "/api/admin/shipments", undefined],
        ["GET", "/api/admin/shipments/1", undefined],
        ["PUT", "/api/admin/shipments/1", { courier_name: "Steadfast" }],
        ["PATCH", "/api/admin/shipments/1/status", { shipping_status: "packed" }],
      ]) {
        assert.equal((await req(path, { method, body })).status, 401);
        assert.equal((await req(path, { method, token: custAToken, body })).status, 403);
      }
    });

    it("rejects shipment creation for pending or nonexistent order", async () => {
      assert.equal(
        (
          await req("/api/admin/shipments", {
            method: "POST",
            token: adminToken,
            body: { order_id: 999999999 },
          })
        ).status,
        404,
      );

      assert.equal(
        (
          await req("/api/admin/shipments", {
            method: "POST",
            token: adminToken,
            body: { order_id: orderDeliveredCod.id },
          })
        ).status,
        409,
      );
    });

    it("creates shipment deriving customer_id from order (anti-spoofing) and prevents duplicate tracking", async () => {
      // Transition orderDeliveredCod to confirmed
      const conf = await req(`/api/admin/orders/${orderDeliveredCod.id}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { order_status: "confirmed" },
      });
      assert.equal(conf.status, 200);

      const tracking = `TRK-${runId}-1`;
      const created = await req("/api/admin/shipments", {
        method: "POST",
        token: adminToken,
        body: {
          order_id: orderDeliveredCod.id,
          customer_id: custBId, // Attempted spoof — MUST be ignored!
          courier_name: "Pathao Courier",
          tracking_number: tracking,
        },
      });
      assert.equal(created.status, 201);
      assert.equal(created.body.data.customer_id, custAId);
      assert.equal(created.body.data.courier_name, "Pathao Courier");
      assert.equal(created.body.data.tracking_number, tracking);
      assert.equal(created.body.data.shipping_status, "pending");
      primaryShipmentId = created.body.shipmentId;
      createdShipmentIds.push(primaryShipmentId);

      // Duplicate active shipment for same order -> 409
      const dupOrder = await req("/api/admin/shipments", {
        method: "POST",
        token: adminToken,
        body: { order_id: orderDeliveredCod.id, courier_name: "RedX" },
      });
      assert.equal(dupOrder.status, 409);

      // Prepare second confirmed order for duplicate tracking & concurrency test
      orderRaceShipment = await placeOrder(custBToken, prodNormalId, 1);
      await req(`/api/admin/orders/${orderRaceShipment.id}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { order_status: "confirmed" },
      });

      const dupTracking = await req("/api/admin/shipments", {
        method: "POST",
        token: adminToken,
        body: { order_id: orderRaceShipment.id, tracking_number: tracking },
      });
      assert.equal(dupTracking.status, 409);
    });

    it("prevents duplicate active shipments under concurrent creation (Promise.all -> [201, 409])", async () => {
      const [r1, r2] = await Promise.all([
        req("/api/admin/shipments", {
          method: "POST",
          token: adminToken,
          body: {
            order_id: orderRaceShipment.id,
            courier_name: "Steadfast",
            tracking_number: `TRK-${runId}-RACE-A`,
          },
        }),
        req("/api/admin/shipments", {
          method: "POST",
          token: adminToken,
          body: {
            order_id: orderRaceShipment.id,
            courier_name: "RedX",
            tracking_number: `TRK-${runId}-RACE-B`,
          },
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      assert.deepEqual(statuses, [201, 409]);

      for (const r of [r1, r2]) {
        if (r.status === 201) createdShipmentIds.push(r.body.shipmentId);
      }
    });

    it("lists, fetches, updates courier/tracking, and enforces status transitions & timestamps", async () => {
      const list = await req(
        `/api/admin/shipments?order_id=${orderDeliveredCod.id}&status=pending`,
        { token: adminToken },
      );
      assert.equal(list.status, 200);
      assert.equal(list.body.data.length, 1);
      assert.equal(list.body.data[0].order_number, orderDeliveredCod.order_number);

      const upd = await req(`/api/admin/shipments/${primaryShipmentId}`, {
        method: "PUT",
        token: adminToken,
        body: {
          courier_name: "Steadfast Courier",
          tracking_number: `TRK-${runId}-UPDATED`,
        },
      });
      assert.equal(upd.status, 200);
      assert.equal(upd.body.data.courier_name, "Steadfast Courier");

      // Invalid transition: pending -> delivered
      const invalidTrans = await req(`/api/admin/shipments/${primaryShipmentId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { shipping_status: "delivered" },
      });
      assert.equal(invalidTrans.status, 409);

      // Valid lifecycle transitions
      for (const st of ["packed", "shipped", "in_transit", "out_for_delivery"]) {
        const res = await req(`/api/admin/shipments/${primaryShipmentId}/status`, {
          method: "PATCH",
          token: adminToken,
          body: { shipping_status: st },
        });
        assert.equal(res.status, 200);
        assert.equal(res.body.data.shipping_status, st);
        if (st === "shipped") {
          assert.ok(res.body.data.shipped_at);
        }
      }

      // Reject delivered_at earlier than shipped_at (400 across UTC DB roundtrip!)
      const beforeShipped = await req(`/api/admin/shipments/${primaryShipmentId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: {
          shipping_status: "delivered",
          delivered_at: "2020-01-01T00:00:00Z",
        },
      });
      assert.equal(beforeShipped.status, 400);

      // Valid delivery
      const delivered = await req(`/api/admin/shipments/${primaryShipmentId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { shipping_status: "delivered" },
      });
      assert.equal(delivered.status, 200);
      assert.equal(delivered.body.data.shipping_status, "delivered");
      assert.ok(delivered.body.data.delivered_at);
      assert.ok(
        new Date(delivered.body.data.delivered_at).getTime() >=
          new Date(delivered.body.data.shipped_at).getTime(),
      );

      // Invalid backward transition: delivered -> pending
      const back = await req(`/api/admin/shipments/${primaryShipmentId}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { shipping_status: "pending" },
      });
      assert.equal(back.status, 409);
    });

    it("exposes shipment info to owning customer via GET /api/orders/:id and blocks IDOR", async () => {
      const ownOrder = await req(`/api/orders/${orderDeliveredCod.id}`, {
        token: custAToken,
      });
      assert.equal(ownOrder.status, 200);
      assert.equal(ownOrder.body.data.shipments.length, 1);
      assert.equal(ownOrder.body.data.shipments[0].id, primaryShipmentId);
      assert.equal(ownOrder.body.data.shipments[0].tracking_number, `TRK-${runId}-UPDATED`);

      const otherCustomer = await req(`/api/orders/${orderDeliveredCod.id}`, {
        token: custBToken,
      });
      assert.equal(otherCustomer.status, 404);
    });
  });

  describe("Task 4 — Admin Dashboard Summary API", () => {
    it("blocks anonymous (401) and customer (403) and validates threshold", async () => {
      assert.equal((await req("/api/admin/dashboard/summary")).status, 401);
      assert.equal(
        (await req("/api/admin/dashboard/summary", { token: custAToken })).status,
        403,
      );
      assert.equal(
        (
          await req("/api/admin/dashboard/summary?low_stock_threshold=0", {
            token: adminToken,
          })
        ).status,
        400,
      );
    });

    it("returns accurate SQL-aggregated metrics and revenue rules", async () => {
      // Transition orderDeliveredCod to delivered (COD payment still 'pending' -> ELIGIBLE)
      for (const st of ["processing", "shipped", "delivered"]) {
        const r = await req(`/api/admin/orders/${orderDeliveredCod.id}/status`, {
          method: "PATCH",
          token: adminToken,
          body: { order_status: st },
        });
        assert.equal(r.status, 200);
      }

      // Create paid confirmed order (total = 1000 + 60 = 1060 -> ELIGIBLE)
      orderPaidConfirmed = await placeOrder(custAToken, prodNormalId, 1);
      const paidUpd = await req(`/api/admin/orders/${orderPaidConfirmed.id}/status`, {
        method: "PATCH",
        token: adminToken,
        body: { order_status: "confirmed", payment_status: "paid" },
      });
      assert.equal(paidUpd.status, 200);

      // Create pending COD order (NOT eligible for revenue)
      orderPending = await placeOrder(custAToken, prodNormalId, 1);

      // Create cancelled order (NOT eligible for revenue)
      orderCancelled = await placeOrder(custBToken, prodNormalId, 1);
      const cancelRes = await req(`/api/orders/${orderCancelled.id}/cancel`, {
        method: "POST",
        token: custBToken,
      });
      assert.equal(cancelRes.status, 200);

      // Expected revenue delta: orderDeliveredCod (860) + orderPaidConfirmed (1060) = 1920
      // (orderRaceShipment is confirmed+pending=0, orderPending is pending+pending=0, orderCancelled=0)
      const dash = await req("/api/admin/dashboard/summary?low_stock_threshold=5", {
        token: adminToken,
      });
      assert.equal(dash.status, 200);
      const data = dash.body.data;

      assert.equal(data.total_products, baselineMetrics.total_products + 2);
      assert.equal(data.total_categories, baselineMetrics.total_categories + 1);
      assert.equal(data.total_customers, baselineMetrics.total_customers);
      assert.equal(data.total_orders, baselineMetrics.total_orders + 5);
      assert.equal(data.pending_orders, baselineMetrics.pending_orders + 1);
      assert.equal(data.completed_orders, baselineMetrics.completed_orders + 1);
      assert.equal(data.total_revenue, Number((baselineMetrics.total_revenue + 1920).toFixed(2)));
      assert.equal(data.low_stock_threshold, 5);
      assert.ok(data.low_stock_products.some((p) => p.id === prodLowStockId));
      assert.ok(!data.low_stock_products.some((p) => p.id === prodNormalId));
      assert.ok(data.recent_orders.length >= 5);
      assert.equal(data.recent_orders[0].password_hash, undefined);
      assert.equal(data.recent_orders[0].token_version, undefined);
      assert.ok(Array.isArray(data.monthly_sales));
      const currentMonth = new Date().toISOString().slice(0, 7);
      const monthRow = data.monthly_sales.find((m) => m.month === currentMonth);
      assert.ok(monthRow);
      assert.ok(monthRow.revenue >= 1920);
    });
  });

  describe("Task 3 — Rate Limiting & Proxy Configuration", () => {
    let rlServer;
    let rlUrl;
    let proxyServer;
    let proxyUrl;

    before(async () => {
      const rlApp = createApp({
        verifyToken: async (token) => {
          if (token === "rl-admin") return { id: 9991, role: "admin" };
          if (token === "rl-cust") return { id: 9992, role: "customer" };
          return null;
        },
        rateLimiters: createDefaultRateLimiters({
          login: { windowMs: 60_000, max: 2 },
          register: { windowMs: 60_000, max: 2 },
          checkout: { windowMs: 60_000, max: 2 },
          coupons: { windowMs: 60_000, max: 2 },
        }),
      });
      await new Promise((resolve) => {
        rlServer = rlApp.listen(0, "127.0.0.1", () => {
          rlUrl = `http://127.0.0.1:${rlServer.address().port}`;
          resolve();
        });
      });

      const prevTrust = process.env.TRUST_PROXY;
      process.env.TRUST_PROXY = "1";
      const proxyApp = createApp({
        verifyToken: null,
        rateLimiters: createDefaultRateLimiters({
          login: { windowMs: 60_000, max: 1 },
        }),
      });
      process.env.TRUST_PROXY = prevTrust ?? "";
      await new Promise((resolve) => {
        proxyServer = proxyApp.listen(0, "127.0.0.1", () => {
          proxyUrl = `http://127.0.0.1:${proxyServer.address().port}`;
          resolve();
        });
      });
    });

    after(async () => {
      if (rlServer) await new Promise((resolve) => rlServer.close(resolve));
      if (proxyServer) await new Promise((resolve) => proxyServer.close(resolve));
    });

    it("enforces 429 + Retry-After on login, register, checkout, and sensitive coupon routes", async () => {
      // Login limiter (max 2)
      const l1 = await requestJson(rlUrl, "/api/auth/login", { method: "POST", body: {} });
      const l2 = await requestJson(rlUrl, "/api/auth/login", { method: "POST", body: {} });
      const l3 = await requestJson(rlUrl, "/api/auth/login", { method: "POST", body: {} });
      assert.equal(l1.status, 400);
      assert.equal(l2.status, 400);
      assert.equal(l3.status, 429);
      assert.ok(Number(l3.headers.get("retry-after")) >= 1);
      assert.equal(l1.headers.get("x-ratelimit-limit"), "2");
      assert.equal(l3.headers.get("x-ratelimit-remaining"), "0");

      // Register limiter is independent (max 2)
      assert.equal(
        (await requestJson(rlUrl, "/api/auth/register", { method: "POST", body: {} })).status,
        400,
      );
      assert.equal(
        (await requestJson(rlUrl, "/api/auth/register", { method: "POST", body: {} })).status,
        400,
      );
      const r3 = await requestJson(rlUrl, "/api/auth/register", { method: "POST", body: {} });
      assert.equal(r3.status, 429);
      assert.ok(Number(r3.headers.get("retry-after")) >= 1);

      // Checkout limiter (max 2 per user)
      assert.equal(
        (await requestJson(rlUrl, "/api/checkout", { method: "POST", token: "rl-cust", body: {} }))
          .status,
        400,
      );
      assert.equal(
        (await requestJson(rlUrl, "/api/checkout", { method: "POST", token: "rl-cust", body: {} }))
          .status,
        400,
      );
      const c3 = await requestJson(rlUrl, "/api/checkout", {
        method: "POST",
        token: "rl-cust",
        body: {},
      });
      assert.equal(c3.status, 429);
      assert.ok(Number(c3.headers.get("retry-after")) >= 1);

      // Sensitive coupon operations limiter (max 2 per admin)
      assert.equal(
        (
          await requestJson(rlUrl, "/api/admin/coupons", {
            method: "POST",
            token: "rl-admin",
            body: {},
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await requestJson(rlUrl, "/api/admin/coupons", {
            method: "POST",
            token: "rl-admin",
            body: {},
          })
        ).status,
        400,
      );
      const cp3 = await requestJson(rlUrl, "/api/admin/coupons", {
        method: "POST",
        token: "rl-admin",
        body: {},
      });
      assert.equal(cp3.status, 429);
      assert.ok(Number(cp3.headers.get("retry-after")) >= 1);
    });

    it("ignores spoofed X-Forwarded-For when TRUST_PROXY is off, respects it when TRUST_PROXY=1", async () => {
      // rlUrl has trust proxy off -> changing X-Forwarded-For does NOT bypass limit
      const spoofed = await requestJson(rlUrl, "/api/auth/login", {
        method: "POST",
        headers: { "X-Forwarded-For": "203.0.113.99" },
        body: {},
      });
      assert.equal(spoofed.status, 429);

      // proxyUrl has trust proxy = 1 -> distinct client IPs have separate buckets
      const ipA1 = await requestJson(proxyUrl, "/api/auth/login", {
        method: "POST",
        headers: { "X-Forwarded-For": "198.51.100.10" },
        body: {},
      });
      const ipA2 = await requestJson(proxyUrl, "/api/auth/login", {
        method: "POST",
        headers: { "X-Forwarded-For": "198.51.100.10" },
        body: {},
      });
      const ipB1 = await requestJson(proxyUrl, "/api/auth/login", {
        method: "POST",
        headers: { "X-Forwarded-For": "198.51.100.20" },
        body: {},
      });
      assert.equal(ipA1.status, 400);
      assert.equal(ipA2.status, 429);
      assert.equal(ipB1.status, 400);
    });

    it("bounds in-memory bucket size via maxKeys without crashing", () => {
      const limiter = createRateLimiter({ windowMs: 60_000, max: 5, maxKeys: 2 });
      const run = (ip) => {
        let status = 200;
        const reqObj = { ip, headers: {} };
        const resObj = {
          setHeader() {},
          status(code) {
            status = code;
            return { json() {} };
          },
        };
        limiter(reqObj, resObj, () => {});
        return status;
      };
      assert.equal(run("1.1.1.1"), 200);
      assert.equal(run("2.2.2.2"), 200);
      assert.equal(run("3.3.3.3"), 200);
    });
  });

  describe("Task 5 — Security Hardening & Data Preservation", () => {
    it("sets security headers and removes X-Powered-By", async () => {
      const res = await req("/");
      assert.equal(res.headers.get("x-powered-by"), null);
      assert.equal(res.headers.get("x-content-type-options"), "nosniff");
      assert.equal(res.headers.get("x-frame-options"), "DENY");
      assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    });

    it("handles malformed JSON (400), oversized body (413), and unknown routes (404) as JSON", async () => {
      const badJson = await req("/api/auth/login", {
        method: "POST",
        rawBody: "{not valid json",
      });
      assert.equal(badJson.status, 400);
      assert.equal(badJson.body.message, "Invalid JSON payload");

      const tooBig = await req("/api/auth/login", {
        method: "POST",
        body: { email: "a@b.co", password: "x".repeat(120 * 1024) },
      });
      assert.equal(tooBig.status, 413);

      const notFound = await req("/api/does-not-exist");
      assert.equal(notFound.status, 404);
      assert.equal(notFound.body.message, "Route not found");
    });

    it("rejects oversized product inputs and oversized login password", async () => {
      const badProd = await req("/api/products", {
        method: "POST",
        token: adminToken,
        body: {
          name: "A".repeat(300),
          price: 9999999999,
          stock: 9999999999,
          category_id: catId,
        },
      });
      assert.equal(badProd.status, 400);
      assert.ok(badProd.body.errors.length >= 3);

      const hugePwd = await req("/api/auth/login", {
        method: "POST",
        body: { email: custAEmail, password: "A".repeat(2000) },
      });
      assert.equal(hugePwd.status, 400);
    });

    it("preserves all existing baseline product records intact", async () => {
      const [current] = await pool.query(
        "SELECT id, name, price, stock, category_id FROM products WHERE id IN (?) ORDER BY id",
        [baselineProducts.map((p) => p.id)],
      );
      assert.deepEqual(current, baselineProducts);
    });
  });
});
