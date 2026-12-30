import pool from "../config/database.js";
import {
  lockCustomerRowRepository,
  findActiveCartByCustomerRepository,
  createActiveCartRepository,
  findCartItemsWithProductRepository,
  findCartItemByCartAndProductRepository,
  findOwnedCartItemRepository,
  findProductForCartRepository,
  upsertCartItemQuantityRepository,
  updateCartItemQuantityRepository,
  deleteOwnedCartItemRepository,
  clearCartItemsRepository,
} from "../repositories/cart.repository.js";
import { AppError } from "../utils/appError.js";
import { toCents, fromCents } from "../utils/money.js";

const buildCartSummary = (cart, rawItems) => {
  let subtotalCents = 0;
  let itemCount = 0;

  const items = rawItems.map((row) => {
    const unitPriceCents = toCents(row.unit_price);
    const lineSubtotalCents = unitPriceCents * Number(row.quantity);
    subtotalCents += lineSubtotalCents;
    itemCount += Number(row.quantity);

    return {
      id: row.id,
      product_id: row.product_id,
      product_name: row.product_name,
      unit_price: fromCents(unitPriceCents),
      quantity: Number(row.quantity),
      line_subtotal: fromCents(lineSubtotalCents),
      available_stock: row.available_stock,
      category_id: row.category_id,
      category_name: row.category_name,
      category_status: row.category_status,
      is_available:
        row.category_id !== null &&
        row.category_status === "active" &&
        row.available_stock !== null &&
        Number(row.available_stock) >= Number(row.quantity),
    };
  });

  return {
    id: cart ? cart.id : null,
    status: cart ? cart.status : "active",
    items,
    item_count: itemCount,
    subtotal: fromCents(subtotalCents),
  };
};

const validateProductAvailability = (product, requestedQuantity) => {
  if (!product) {
    throw new AppError(404, "Product not found");
  }

  if (product.category_id === null || product.category_status !== "active") {
    throw new AppError(400, "Product is not available in an active category");
  }

  if (
    product.stock === null ||
    Number(product.stock) < Number(requestedQuantity)
  ) {
    throw new AppError(409, "Insufficient product stock", [
      `Only ${product.stock ?? 0} unit(s) available for '${product.name}'`,
    ]);
  }
};

export const getCartService = async (customerId) => {
  try {
    const cart = await findActiveCartByCustomerRepository(customerId);
    if (!cart) {
      return buildCartSummary(null, []);
    }

    const items = await findCartItemsWithProductRepository(cart.id);
    return buildCartSummary(cart, items);
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Cart Service Error:", error.message);
    }
    throw error;
  }
};

export const addCartItemService = async (
  customerId,
  { product_id, quantity },
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Serialize active cart creation & updates for this customer.
    await lockCustomerRowRepository(customerId, conn);

    let cart = await findActiveCartByCustomerRepository(customerId, conn, {
      forUpdate: true,
    });

    if (!cart) {
      const cartId = await createActiveCartRepository(customerId, conn);
      cart = { id: cartId, customer_id: customerId, status: "active" };
    }

    const product = await findProductForCartRepository(product_id, conn, {
      forUpdate: true,
    });

    const existingItem = await findCartItemByCartAndProductRepository(
      cart.id,
      product_id,
      conn,
      { forUpdate: true },
    );

    const nextQuantity = existingItem
      ? Number(existingItem.quantity) + Number(quantity)
      : Number(quantity);

    validateProductAvailability(product, nextQuantity);

    await upsertCartItemQuantityRepository(
      cart.id,
      product_id,
      nextQuantity,
      conn,
    );

    const items = await findCartItemsWithProductRepository(cart.id, conn);
    await conn.commit();

    return buildCartSummary(cart, items);
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Add Cart Item Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};

export const updateCartItemService = async (
  customerId,
  cartItemId,
  { quantity },
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const item = await findOwnedCartItemRepository(
      cartItemId,
      customerId,
      conn,
      { forUpdate: true },
    );

    if (!item) {
      throw new AppError(404, "Cart item not found");
    }

    const product = await findProductForCartRepository(item.product_id, conn, {
      forUpdate: true,
    });

    validateProductAvailability(product, quantity);

    await updateCartItemQuantityRepository(item.id, quantity, conn);

    const cart = await findActiveCartByCustomerRepository(customerId, conn);
    const items = await findCartItemsWithProductRepository(item.cart_id, conn);

    await conn.commit();
    return buildCartSummary(cart, items);
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Update Cart Item Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};

export const removeCartItemService = async (customerId, cartItemId) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const deleteResult = await deleteOwnedCartItemRepository(
      cartItemId,
      customerId,
      conn,
    );

    if (deleteResult.affectedRows === 0) {
      throw new AppError(404, "Cart item not found");
    }

    const cart = await findActiveCartByCustomerRepository(customerId, conn);
    const items = cart
      ? await findCartItemsWithProductRepository(cart.id, conn)
      : [];

    await conn.commit();
    return buildCartSummary(cart, items);
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Remove Cart Item Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};

export const clearCartService = async (customerId) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const cart = await findActiveCartByCustomerRepository(customerId, conn, {
      forUpdate: true,
    });

    if (cart) {
      await clearCartItemsRepository(cart.id, conn);
    }

    await conn.commit();
    return buildCartSummary(cart, []);
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Clear Cart Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};
