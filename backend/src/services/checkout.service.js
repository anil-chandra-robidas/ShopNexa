import crypto from "crypto";
import pool from "../config/database.js";
import {
  lockCustomerRowRepository,
  findActiveCartByCustomerRepository,
  findCartItemsWithProductRepository,
  clearCartItemsRepository,
} from "../repositories/cart.repository.js";
import {
  lockProductsForCheckoutRepository,
  deductProductStockAtomicRepository,
  createInventoryMovementRepository,
} from "../repositories/inventory.repository.js";
import {
  findCouponByCodeForUpdateRepository,
  incrementCouponUsageAtomicRepository,
} from "../repositories/coupons.repository.js";
import {
  createOrderRepository,
  createOrderItemRepository,
  findOrderByIdempotencyKeyRepository,
  findOrderByIdRepository,
  findOrderItemsRepository,
} from "../repositories/orders.repository.js";
import { findPaymentsByOrderIdRepository } from "../repositories/payments.repository.js";
import { initiatePaymentInTransaction } from "./payments/payment.service.js";
import { AppError } from "../utils/appError.js";
import { toCents, fromCents, formatMoney } from "../utils/money.js";

// Server-side configurable shipping rule (env overrides supported).
const getShippingRuleCents = () => {
  const freeThreshold = Number(process.env.FREE_SHIPPING_THRESHOLD ?? 5000);
  const standardCost = Number(process.env.STANDARD_SHIPPING_COST ?? 60);

  return {
    freeThresholdCents: Number.isFinite(freeThreshold) && freeThreshold >= 0
      ? toCents(freeThreshold)
      : toCents(5000),
    standardCostCents: Number.isFinite(standardCost) && standardCost >= 0
      ? toCents(standardCost)
      : toCents(60),
  };
};

const generateOrderNumber = () =>
  `SNX-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;

const hydrateOrder = async (order, conn = null) => {
  const items = await findOrderItemsRepository(order.id, conn);
  const payments = await findPaymentsByOrderIdRepository(order.id, conn);

  return {
    ...order,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    shipping_cost: Number(order.shipping_cost),
    total_amount: Number(order.total_amount),
    items: items.map((item) => ({
      ...item,
      unit_price: Number(item.unit_price),
      subtotal: Number(item.subtotal),
    })),
    payments: payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
  };
};

const validateAndComputeCoupon = async (couponCode, subtotalCents, conn) => {
  const coupon = await findCouponByCodeForUpdateRepository(couponCode, conn);

  if (!coupon) {
    throw new AppError(400, "Invalid coupon code");
  }

  if (coupon.status !== "active") {
    throw new AppError(400, "Coupon is not active");
  }

  const nowMs = new Date(coupon.db_now).getTime();

  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > nowMs) {
    throw new AppError(400, "Coupon is not yet active");
  }

  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= nowMs) {
    throw new AppError(400, "Coupon has expired");
  }

  const minOrderCents = toCents(coupon.minimum_order_amount);
  if (subtotalCents < minOrderCents) {
    throw new AppError(
      400,
      `Minimum order amount of ${formatMoney(minOrderCents)} is required for this coupon`,
    );
  }

  if (
    coupon.usage_limit !== null &&
    Number(coupon.used_count) >= Number(coupon.usage_limit)
  ) {
    throw new AppError(409, "Coupon usage limit has been reached");
  }

  let discountCents = 0;
  if (coupon.discount_type === "percentage") {
    discountCents = Math.round(
      (subtotalCents * Number(coupon.discount_value)) / 100,
    );
    if (coupon.maximum_discount !== null) {
      const maxDiscountCents = toCents(coupon.maximum_discount);
      discountCents = Math.min(discountCents, maxDiscountCents);
    }
  } else {
    discountCents = toCents(coupon.discount_value);
  }

  // Never allow discount to exceed subtotal
  discountCents = Math.min(Math.max(discountCents, 0), subtotalCents);

  return { coupon, discountCents };
};

export const checkoutService = async (
  customerId,
  {
    shipping_address,
    payment_method = "cod",
    coupon_code = null,
    notes = null,
    idempotency_key = null,
  },
) => {
  // Fast pre-check for duplicate idempotency key before acquiring write locks.
  if (idempotency_key) {
    const existingOrder = await findOrderByIdempotencyKeyRepository(
      customerId,
      idempotency_key,
    );
    if (existingOrder) {
      return {
        order: await hydrateOrder(existingOrder),
        idempotentReplay: true,
      };
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Serialize concurrent checkouts for the same customer.
    await lockCustomerRowRepository(customerId, conn);

    // 2. Re-check idempotency key inside the locked transaction.
    if (idempotency_key) {
      const existingInTx = await findOrderByIdempotencyKeyRepository(
        customerId,
        idempotency_key,
        conn,
      );
      if (existingInTx) {
        await conn.commit();
        return {
          order: await hydrateOrder(existingInTx),
          idempotentReplay: true,
        };
      }
    }

    // 3. Load and lock active cart.
    const cart = await findActiveCartByCustomerRepository(customerId, conn, {
      forUpdate: true,
    });
    if (!cart) {
      throw new AppError(400, "Cart is empty");
    }

    const cartItems = await findCartItemsWithProductRepository(cart.id, conn, {
      forUpdate: true,
    });
    if (cartItems.length === 0) {
      throw new AppError(400, "Cart is empty");
    }

    // 4. Lock all referenced products in ascending ID order (deadlock-safe).
    const productIds = cartItems.map((item) => item.product_id);
    const lockedProducts = await lockProductsForCheckoutRepository(
      productIds,
      conn,
    );
    const productMap = new Map(lockedProducts.map((p) => [p.id, p]));

    // 5. Verify product existence, active category, stock, and compute subtotal from DB prices.
    let subtotalCents = 0;
    const preparedItems = [];

    for (const cartItem of cartItems) {
      const product = productMap.get(cartItem.product_id);
      if (!product) {
        throw new AppError(
          404,
          `Product ID ${cartItem.product_id} no longer exists`,
        );
      }

      if (product.category_id === null || product.category_status !== "active") {
        throw new AppError(
          400,
          `Product '${product.name}' is not available in an active category`,
        );
      }

      const qty = Number(cartItem.quantity);
      if (product.stock === null || Number(product.stock) < qty) {
        throw new AppError(
          409,
          `Insufficient stock for product '${product.name}'`,
          [
            `Requested ${qty}, available ${product.stock ?? 0}`,
          ],
        );
      }

      const unitPriceCents = toCents(product.price);
      const lineSubtotalCents = unitPriceCents * qty;
      subtotalCents += lineSubtotalCents;

      preparedItems.push({
        productId: product.id,
        productName: product.name,
        unitPriceCents,
        quantity: qty,
        lineSubtotalCents,
      });
    }

    // 6. Validate & lock coupon if provided (server-side only).
    let appliedCoupon = null;
    let discountCents = 0;

    if (coupon_code) {
      const result = await validateAndComputeCoupon(
        coupon_code,
        subtotalCents,
        conn,
      );
      appliedCoupon = result.coupon;
      discountCents = result.discountCents;

      const incResult = await incrementCouponUsageAtomicRepository(
        appliedCoupon.id,
        conn,
      );
      if (incResult.affectedRows !== 1) {
        throw new AppError(409, "Coupon usage limit has been reached");
      }
    }

    // 7. Server-side shipping cost & final total calculation.
    const { freeThresholdCents, standardCostCents } = getShippingRuleCents();
    const discountedSubtotalCents = subtotalCents - discountCents;
    const shippingCostCents =
      discountedSubtotalCents >= freeThresholdCents ? 0 : standardCostCents;
    const totalAmountCents = discountedSubtotalCents + shippingCostCents;

    // 8. Create order record.
    const orderNumber = generateOrderNumber();
    const orderInsert = await createOrderRepository(
      {
        customerId,
        orderNumber,
        couponId: appliedCoupon ? appliedCoupon.id : null,
        couponCode: appliedCoupon ? appliedCoupon.code : null,
        subtotal: formatMoney(subtotalCents),
        discount: formatMoney(discountCents),
        shippingCost: formatMoney(shippingCostCents),
        totalAmount: formatMoney(totalAmountCents),
        orderStatus: "pending",
        paymentStatus: "pending",
        shippingAddress: shipping_address,
        notes,
        idempotencyKey: idempotency_key,
      },
      conn,
    );
    const orderId = orderInsert.insertId;

    // 9. Create order item snapshots, deduct stock atomically, and log inventory movements.
    for (const item of preparedItems) {
      await createOrderItemRepository(
        {
          orderId,
          productId: item.productId,
          productName: item.productName,
          unitPrice: formatMoney(item.unitPriceCents),
          quantity: item.quantity,
          subtotal: formatMoney(item.lineSubtotalCents),
        },
        conn,
      );

      const stockResult = await deductProductStockAtomicRepository(
        item.productId,
        item.quantity,
        conn,
      );
      if (stockResult.affectedRows !== 1) {
        throw new AppError(
          409,
          `Insufficient stock for product '${item.productName}'`,
        );
      }

      await createInventoryMovementRepository(
        {
          productId: item.productId,
          movementType: "sale",
          quantity: item.quantity,
          referenceType: "order",
          referenceId: orderId,
          note: `Stock deducted for order ${orderNumber}`,
        },
        conn,
      );
    }

    // 10. Create COD payment record (only when total_amount > 0 per CHECK constraint).
    if (totalAmountCents > 0) {
      await initiatePaymentInTransaction(
        {
          paymentMethod: payment_method,
          orderId,
          amount: formatMoney(totalAmountCents),
        },
        conn,
      );
    }

    // 11. Clear active cart items after successful checkout.
    await clearCartItemsRepository(cart.id, conn);

    // 12. Commit entire checkout transaction atomically.
    const createdOrder = await findOrderByIdRepository(orderId, conn);
    const hydrated = await hydrateOrder(createdOrder, conn);
    await conn.commit();

    return {
      order: hydrated,
      idempotentReplay: false,
    };
  } catch (error) {
    await conn.rollback();

    // Handle concurrent duplicate idempotency key gracefully.
    if (
      error?.code === "ER_DUP_ENTRY" &&
      String(error.sqlMessage || "").includes("uk_orders_customer_idempotency") &&
      idempotency_key
    ) {
      const existingOrder = await findOrderByIdempotencyKeyRepository(
        customerId,
        idempotency_key,
      );
      if (existingOrder) {
        return {
          order: await hydrateOrder(existingOrder),
          idempotentReplay: true,
        };
      }
    }

    if (!(error instanceof AppError)) {
      console.error("Checkout Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};
