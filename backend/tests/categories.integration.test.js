import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import pool from "../src/config/database.js";

const runId = Date.now();
const ADMIN_TOKEN = `admin-token-${runId}`;
const CUSTOMER_TOKEN = `customer-token-${runId}`;

const verifyToken = async (token) => {
  if (token === ADMIN_TOKEN) {
    return { id: 1, role: "admin", email: "admin@shopnexa.test" };
  }
  if (token === CUSTOMER_TOKEN) {
    return { id: 2, role: "customer", email: "customer@shopnexa.test" };
  }
  return null;
};

let server;
let baseUrl;
let failClosedServer;
let failClosedUrl;

const createdCategoryIds = [];
const createdProductIds = [];
let baselineProducts = [];

const requestJson = async (url, path, { method = "GET", token = null, body = undefined } = {}) => {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${url}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json();
  return { status: res.status, body: json };
};

before(async () => {
  // Snapshot existing products to prove preservation
  const [rows] = await pool.query(
    "SELECT id, name, price, stock, category_id FROM products ORDER BY id",
  );
  baselineProducts = rows;

  const app = createApp({ verifyToken });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  // Also mount fail-closed app (verifyToken = null)
  const failClosedApp = createApp({ verifyToken: null });
  await new Promise((resolve) => {
    failClosedServer = failClosedApp.listen(0, "127.0.0.1", () => {
      const addr = failClosedServer.address();
      failClosedUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  // Clean up test products first (FK RESTRICT on categories)
  if (createdProductIds.length > 0) {
    await pool.query("DELETE FROM products WHERE id IN (?)", [createdProductIds]);
  }
  if (createdCategoryIds.length > 0) {
    await pool.query("DELETE FROM categories WHERE id IN (?)", [createdCategoryIds]);
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (failClosedServer) {
    await new Promise((resolve) => failClosedServer.close(resolve));
  }
  await pool.end();
});

describe("ShopNexa Category Module Tests (1–20)", () => {
  let primaryCategoryId;
  let autoSlugCategoryId;
  let inactiveCategoryId;
  let emptyCategoryId;
  let secondAutoSlugBase;

  it("0. Default fail-closed app rejects admin routes with 401 when auth is unconfigured", async () => {
    const res = await requestJson(failClosedUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: `FailClosed ${runId}` },
    });
    assert.equal(res.status, 401);
  });

  it("19. Customer cannot create category (403) and anonymous cannot create category (401)", async () => {
    const anon = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      body: { name: `Anon Cat ${runId}` },
    });
    assert.equal(anon.status, 401);

    const customer = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: CUSTOMER_TOKEN,
      body: { name: `Customer Cat ${runId}` },
    });
    assert.equal(customer.status, 403);
  });

  it("20 & 1. Admin can create a valid category", async () => {
    const res = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Electronics ${runId}`,
        slug: `electronics-${runId}`,
        description: "Phones, laptops, and accessories",
        status: "active",
      },
    });

    assert.equal(res.status, 201);
    assert.ok(res.body.categoryId);
    assert.equal(res.body.data.name, `Electronics ${runId}`);
    assert.equal(res.body.data.slug, `electronics-${runId}`);
    assert.equal(res.body.data.status, "active");

    primaryCategoryId = res.body.categoryId;
    createdCategoryIds.push(primaryCategoryId);
  });

  it("2. Reject duplicate category name with 409", async () => {
    const res = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Electronics ${runId}`,
        slug: `electronics-other-${runId}`,
      },
    });
    assert.equal(res.status, 409);
  });

  it("3. Reject duplicate explicit category slug with 409", async () => {
    const res = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Electronics Alt ${runId}`,
        slug: `electronics-${runId}`,
      },
    });
    assert.equal(res.status, 409);
  });

  it("4. Automatic slug generation when slug is omitted", async () => {
    secondAutoSlugBase = `smart-gadgets-${runId}`;
    const res = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Smart Gadgets! ${runId}`,
        description: "Auto-slugged category",
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.slug, secondAutoSlugBase);
    autoSlugCategoryId = res.body.categoryId;
    createdCategoryIds.push(autoSlugCategoryId);
  });

  it("5. Automatic duplicate slug suffix when generated base slug collides", async () => {
    // Punctuation-only difference yields the exact same generated base slug
    const res = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Smart Gadgets? ${runId}`,
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.slug, `${secondAutoSlugBase}-2`);
    emptyCategoryId = res.body.categoryId;
    createdCategoryIds.push(emptyCategoryId);
  });

  it("6. Get all categories (public read)", async () => {
    const res = await requestJson(baseUrl, "/api/categories");
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length >= 3);
    assert.ok(res.body.pagination);
  });

  it("7. Search categories by keyword", async () => {
    const res = await requestJson(
      baseUrl,
      `/api/categories?search=${encodeURIComponent(`Smart Gadgets`)}&limit=50`,
    );
    assert.equal(res.status, 200);
    const ids = res.body.data.map((c) => c.id);
    assert.ok(ids.includes(autoSlugCategoryId));
    assert.ok(ids.includes(emptyCategoryId));
    assert.ok(!ids.includes(primaryCategoryId));
  });

  it("8. Pagination returns bounded page size and metadata", async () => {
    const page1 = await requestJson(
      baseUrl,
      `/api/categories?search=${runId}&page=1&limit=2`,
    );
    const page2 = await requestJson(
      baseUrl,
      `/api/categories?search=${runId}&page=2&limit=2`,
    );

    assert.equal(page1.status, 200);
    assert.equal(page1.body.data.length, 2);
    assert.equal(page1.body.pagination.total, 3);
    assert.equal(page1.body.pagination.totalPages, 2);

    assert.equal(page2.status, 200);
    assert.equal(page2.body.data.length, 1);
  });

  it("9. Status filtering returns only matching categories", async () => {
    const createInactive = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Seasonal ${runId}`,
        status: "inactive",
      },
    });
    assert.equal(createInactive.status, 201);
    inactiveCategoryId = createInactive.body.categoryId;
    createdCategoryIds.push(inactiveCategoryId);

    const activeRes = await requestJson(
      baseUrl,
      `/api/categories?search=${runId}&status=active`,
    );
    const inactiveRes = await requestJson(
      baseUrl,
      `/api/categories?search=${runId}&status=inactive`,
    );

    assert.equal(activeRes.status, 200);
    assert.ok(activeRes.body.data.every((c) => c.status === "active"));
    assert.ok(!activeRes.body.data.some((c) => c.id === inactiveCategoryId));

    assert.equal(inactiveRes.status, 200);
    assert.ok(inactiveRes.body.data.some((c) => c.id === inactiveCategoryId));
    assert.ok(inactiveRes.body.data.every((c) => c.status === "inactive"));
  });

  it("10. Get category by ID", async () => {
    const res = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}`,
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.id, primaryCategoryId);
  });

  it("11. Invalid category ID returns 400", async () => {
    for (const badId of ["abc", "0", "-5", "1.5", "%20%20"]) {
      const res = await requestJson(baseUrl, `/api/categories/${badId}`);
      assert.equal(res.status, 400, `Expected 400 for ID "${badId}"`);
    }
  });

  it("12. Update category name and description", async () => {
    const res = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Consumer Electronics ${runId}`,
          description: "Updated description",
        },
      },
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.changed, true);
    assert.equal(res.body.data.name, `Consumer Electronics ${runId}`);
    assert.equal(res.body.data.description, "Updated description");
  });

  it("13. Update category slug", async () => {
    const newSlug = `consumer-electronics-${runId}`;
    const res = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { slug: newSlug },
      },
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.data.slug, newSlug);

    // Updating to another category's slug fails with 409
    const conflict = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { slug: secondAutoSlugBase },
      },
    );
    assert.equal(conflict.status, 409);
  });

  it("14. Update category status via PATCH", async () => {
    const deactivate = await requestJson(
      baseUrl,
      `/api/categories/${autoSlugCategoryId}/status`,
      {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { status: "inactive" },
      },
    );
    assert.equal(deactivate.status, 200);
    assert.equal(deactivate.body.data.status, "inactive");
    assert.equal(deactivate.body.changed, true);

    const reactivate = await requestJson(
      baseUrl,
      `/api/categories/${autoSlugCategoryId}/status`,
      {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { status: "active" },
      },
    );
    assert.equal(reactivate.status, 200);
    assert.equal(reactivate.body.data.status, "active");
  });

  it("15. Invalid status returns 400", async () => {
    const res = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}/status`,
      {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { status: "archived" },
      },
    );
    assert.equal(res.status, 400);
  });

  it("16. Delete empty category returns 200", async () => {
    const res = await requestJson(
      baseUrl,
      `/api/categories/${emptyCategoryId}`,
      {
        method: "DELETE",
        token: ADMIN_TOKEN,
      },
    );
    assert.equal(res.status, 200);
    assert.equal(res.body.deletedCategoryId, emptyCategoryId);

    const check = await requestJson(
      baseUrl,
      `/api/categories/${emptyCategoryId}`,
    );
    assert.equal(check.status, 404);
  });

  it("17. Delete category containing products returns 409", async () => {
    const prod = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Test Linked Product ${runId}`,
        price: 999.99,
        stock: 5,
        category_id: primaryCategoryId,
      },
    });
    assert.equal(prod.status, 201);
    createdProductIds.push(prod.body.productId);

    const delRes = await requestJson(
      baseUrl,
      `/api/categories/${primaryCategoryId}`,
      {
        method: "DELETE",
        token: ADMIN_TOKEN,
      },
    );
    assert.equal(delRes.status, 409);
  });

  it("18. Delete nonexistent category returns 404", async () => {
    const res = await requestJson(baseUrl, "/api/categories/999999999", {
      method: "DELETE",
      token: ADMIN_TOKEN,
    });
    assert.equal(res.status, 404);
  });
});

describe("Product-Category Integration & Regression Tests (1–8)", () => {
  let activeCatA;
  let activeCatB;
  let inactiveCat;
  let testProductId;

  before(async () => {
    const a = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: `ProdCat A ${runId}`, status: "active" },
    });
    const b = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: `ProdCat B ${runId}`, status: "active" },
    });
    const c = await requestJson(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: `ProdCat Inactive ${runId}`, status: "inactive" },
    });

    activeCatA = a.body.categoryId;
    activeCatB = b.body.categoryId;
    inactiveCat = c.body.categoryId;
    createdCategoryIds.push(activeCatA, activeCatB, inactiveCat);
  });

  it("1. Create product with valid active category", async () => {
    const missingCat = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: `No Cat ${runId}`, price: 50, stock: 2 },
    });
    assert.equal(missingCat.status, 400);

    const res = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Integration Phone ${runId}`,
        price: 499.5,
        stock: 15,
        category_id: activeCatA,
      },
    });
    assert.equal(res.status, 201);
    assert.ok(res.body.productId);
    testProductId = res.body.productId;
    createdProductIds.push(testProductId);
  });

  it("2. Reject product create with nonexistent category (404)", async () => {
    const res = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Ghost Cat Prod ${runId}`,
        price: 100,
        stock: 1,
        category_id: 999999999,
      },
    });
    assert.equal(res.status, 404);
  });

  it("3. Reject product create with inactive category (400)", async () => {
    const res = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: `Inactive Cat Prod ${runId}`,
        price: 100,
        stock: 1,
        category_id: inactiveCat,
      },
    });
    assert.equal(res.status, 400);
  });

  it("4. Update product category (reject inactive, allow valid, preserve when omitted)", async () => {
    const badUpdate = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Integration Phone ${runId}`,
          price: 499.5,
          stock: 15,
          category_id: inactiveCat,
        },
      },
    );
    assert.equal(badUpdate.status, 400);

    const goodUpdate = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Integration Phone Pro ${runId}`,
          price: 599.5,
          stock: 12,
          category_id: activeCatB,
        },
      },
    );
    assert.equal(goodUpdate.status, 200);
    assert.equal(goodUpdate.body.data.changed, true);

    // Omitting category_id keeps activeCatB
    const keepCat = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Integration Phone Pro ${runId}`,
          price: 600,
          stock: 12,
        },
      },
    );
    assert.equal(keepCat.status, 200);

    const fetched = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
    );
    assert.equal(fetched.status, 200);
    assert.equal(fetched.body.data.category_id, activeCatB);
  });

  it("5. Filter products by category & exclude inactive category products for customers", async () => {
    const byCatB = await requestJson(
      baseUrl,
      `/api/products?category_id=${activeCatB}`,
    );
    assert.equal(byCatB.status, 200);
    assert.ok(byCatB.body.data.some((p) => p.id === testProductId));
    assert.ok(byCatB.body.data.every((p) => p.category_id === activeCatB));

    // Deactivate category B -> customer must NOT see product, admin MUST see product
    await requestJson(baseUrl, `/api/categories/${activeCatB}/status`, {
      method: "PATCH",
      token: ADMIN_TOKEN,
      body: { status: "inactive" },
    });

    const custList = await requestJson(baseUrl, "/api/products");
    assert.equal(custList.status, 200);
    assert.ok(!custList.body.data.some((p) => p.id === testProductId));

    const custSingle = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
    );
    assert.equal(custSingle.status, 404);

    const adminList = await requestJson(baseUrl, "/api/products", {
      token: ADMIN_TOKEN,
    });
    assert.equal(adminList.status, 200);
    assert.ok(adminList.body.data.some((p) => p.id === testProductId));

    const adminSingle = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      { token: ADMIN_TOKEN },
    );
    assert.equal(adminSingle.status, 200);

    // Updating product while leaving its now-inactive category unchanged still works
    const unchangedCatUpdate = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Integration Phone Pro ${runId}`,
          price: 610,
          stock: 10,
          category_id: activeCatB,
        },
      },
    );
    assert.equal(unchangedCatUpdate.status, 200);
  });

  it("6. Admin can find unassigned products; anonymous/customer blocked (401/403)", async () => {
    const anonRoute = await requestJson(baseUrl, "/api/products/unassigned");
    assert.equal(anonRoute.status, 401);

    const custRoute = await requestJson(baseUrl, "/api/products/unassigned", {
      token: CUSTOMER_TOKEN,
    });
    assert.equal(custRoute.status, 403);

    const custQuery = await requestJson(
      baseUrl,
      "/api/products?unassigned=true",
      { token: CUSTOMER_TOKEN },
    );
    assert.equal(custQuery.status, 403);

    const adminRoute = await requestJson(baseUrl, "/api/products/unassigned", {
      token: ADMIN_TOKEN,
    });
    assert.equal(adminRoute.status, 200);
    assert.ok(adminRoute.body.data.every((p) => p.category_id === null));
    assert.ok(adminRoute.body.data.length >= baselineProducts.filter((p) => p.category_id === null).length);

    const adminQuery = await requestJson(
      baseUrl,
      "/api/products?unassigned=true",
      { token: ADMIN_TOKEN },
    );
    assert.equal(adminQuery.status, 200);
    assert.equal(adminQuery.body.data.length, adminRoute.body.data.length);
  });

  it("7. Existing product records are preserved intact", async () => {
    const [current] = await pool.query(
      "SELECT id, name, price, stock, category_id FROM products WHERE id IN (?) ORDER BY id",
      [baselineProducts.map((p) => p.id)],
    );
    assert.deepEqual(current, baselineProducts);
  });

  it("8. Product CRUD regression checks (invalid data, invalid ID, delete, 404)", async () => {
    const invalidId = await requestJson(baseUrl, "/api/products/%20%20");
    assert.equal(invalidId.status, 400);

    const badBody = await requestJson(baseUrl, "/api/products", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: { name: "", price: -10, stock: true, category_id: activeCatA },
    });
    assert.equal(badBody.status, 400);

    const noChange = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: `Integration Phone Pro ${runId}`,
          price: 610,
          stock: 10,
          category_id: activeCatB,
        },
      },
    );
    assert.equal(noChange.status, 200);
    assert.equal(noChange.body.data.changed, false);

    const del = await requestJson(baseUrl, `/api/products/${testProductId}`, {
      method: "DELETE",
      token: ADMIN_TOKEN,
    });
    assert.equal(del.status, 200);
    assert.equal(del.body.deletedProductId, testProductId);

    const delAgain = await requestJson(
      baseUrl,
      `/api/products/${testProductId}`,
      { method: "DELETE", token: ADMIN_TOKEN },
    );
    assert.equal(delAgain.status, 404);
  });
});
