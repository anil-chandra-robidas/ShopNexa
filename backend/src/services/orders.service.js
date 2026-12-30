import pool from "../config/database.js";
import {
  findOrdersRepository,
  findOrderByIdRepository,
  findOwnedOrderByIdRepository,
  findOrderItemsRepository,
  updateOrderStatusesRepository,
} from "../repositories/orders.repository.js";
import {
  findPaymentsByOrderIdRepository,
  updatePaymentStatusByOrderRepository,
  cancelPendingPaymentsByOrderRepository,
} from "../repositories/payments.repository.js";
import { findShipmentsByOrderIdRepository } from "../repositories/shipments.repository.js";
import {
  createInventoryMovementRepository,
  restoreProductStockRepository,
} from "../repositories/inventory.repository.js";
import { AppError } from "../utils/appError.js";

// Strict server-side order lifecycle transitions.
export const ALLOWED_ORDER_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  refunded: [],
};

// Customers can self-cancel only before order enters processing/shipping.
const CUSTOMER_CANCELLABLE_STATUSES = ["pending", "confirmed"];

const hydrateOrder = async (order, conn = null) => {
  const items = await findOrderItemsRepository(order.id, conn);
  const payments = await findPaymentsByOrderIdRepository(order.id, conn);
  const shipments = await findShipmentsByOrderIdRepository(order.id, conn);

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
    shipments,
  };
};

// Restores stock for an order inside an active transaction while preventing duplicate restoration.
const restoreOrderInventoryOnce = async (order, conn) => {
  const items = await findOrderItemsRepository(order.id, conn, {
    forUpdate: true,
  });

  for (const item of items) {
    try {
      await createInventoryMovementRepository(
        {
          productId: item.product_id,
          movementType: "return",
          quantity: item.quantity,
          referenceType: "order",
          referenceId: order.id,
          note: `Stock restored on cancellation of order ${order.order_number}`,
        },
        conn,
      );
    } catch (error) {
      // Unique constraint uk_inventory_movements_unique_ref guarantees no duplicate restoration.
      if (error?.code === "ER_DUP_ENTRY") {
        continue;
      }
      throw error;
    }

    await restoreProductStockRepository(item.product_id, item.quantity, conn);
  }
};

export const getCustomerOrdersService = async (
  customerId,
  { orderStatus = null, page = 1, limit = 20 } = {},
) => {
  try {
    const offset = (page - 1) * limit;
    const { items, total } = await findOrdersRepository({
      customerId,
      orderStatus,
      limit,
      offset,
    });

    return {
      orders: items.map((order) => ({
        ...order,
        subtotal: Number(order.subtotal),
        discount: Number(order.discount),
        shipping_cost: Number(order.shipping_cost),
        total_amount: Number(order.total_amount),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Customer Orders Service Error:", error.message);
    }
    throw error;
  }
};

export const getCustomerOrderByIdService = async (customerId, orderId) => {
  try {
    const order = await findOwnedOrderByIdRepository(orderId, customerId);
    if (!order) {
      throw new AppError(404, "Order not found");
    }

    return hydrateOrder(order);
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Customer Order By ID Service Error:", error.message);
    }
    throw error;
  }
};

export const getAdminOrdersService = async ({
  orderStatus = null,
  page = 1,
  limit = 20,
} = {}) => {
  try {
    const offset = (page - 1) * limit;
    const { items, total } = await findOrdersRepository({
      orderStatus,
      limit,
      offset,
    });

    return {
      orders: items.map((order) => ({
        ...order,
        subtotal: Number(order.subtotal),
        discount: Number(order.discount),
        shipping_cost: Number(order.shipping_cost),
        total_amount: Number(order.total_amount),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Admin Orders Service Error:", error.message);
    }
    throw error;
  }
};

export const cancelCustomerOrderService = async (customerId, orderId) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const order = await findOwnedOrderByIdRepository(
      orderId,
      customerId,
      conn,
      { forUpdate: true },
    );

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    if (order.order_status === "cancelled") {
      throw new AppError(409, "Order is already cancelled");
    }

    if (!CUSTOMER_CANCELLABLE_STATUSES.includes(order.order_status)) {
      throw new AppError(
        409,
        `Order in '${order.order_status}' status cannot be cancelled by customer`,
      );
    }

    await updateOrderStatusesRepository(
      order.id,
      { orderStatus: "cancelled" },
      conn,
    );
    await cancelPendingPaymentsByOrderRepository(order.id, conn);
    await restoreOrderInventoryOnce(order, conn);

    const updated = await findOrderByIdRepository(order.id, conn);
    const hydrated = await hydrateOrder(updated, conn);
    await conn.commit();

    return hydrated;
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Cancel Order Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};

export const updateAdminOrderStatusService = async (
  orderId,
  { order_status, payment_status },
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const order = await findOrderByIdRepository(orderId, conn, {
      forUpdate: true,
    });

    if (!order) {
      throw new AppError(404, "Order not found");
    }

    let isCancellingNow = false;

    if (order_status !== undefined && order_status !== order.order_status) {
      const allowed = ALLOWED_ORDER_TRANSITIONS[order.order_status] || [];
      if (!allowed.includes(order_status)) {
        throw new AppError(
          409,
          `Invalid order status transition from '${order.order_status}' to '${order_status}'`,
        );
      }

      if (order_status === "cancelled") {
        isCancellingNow = true;
      }
    }

    await updateOrderStatusesRepository(
      order.id,
      {
        orderStatus: order_status,
        paymentStatus: payment_status,
      },
      conn,
    );

    if (payment_status !== undefined) {
      await updatePaymentStatusByOrderRepository(order.id, payment_status, conn);
    } else if (isCancellingNow) {
      await cancelPendingPaymentsByOrderRepository(order.id, conn);
    }

    if (isCancellingNow) {
      await restoreOrderInventoryOnce(order, conn);
    }

    const updated = await findOrderByIdRepository(order.id, conn);
    const hydrated = await hydrateOrder(updated, conn);
    await conn.commit();

    return hydrated;
  } catch (error) {
    await conn.rollback();
    if (!(error instanceof AppError)) {
      console.error("Update Admin Order Status Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};
