import pool from "../config/database.js";
import {
  createShipmentRepository,
  findActiveShipmentByOrderRepository,
  findShipmentByIdRepository,
  findShipmentByTrackingNumberRepository,
  findShipmentsRepository,
  updateShipmentRepository,
} from "../repositories/shipments.repository.js";
import { findOrderByIdRepository } from "../repositories/orders.repository.js";
import { AppError } from "../utils/appError.js";

const SHIPPABLE_ORDER_STATUSES = ["confirmed", "processing", "shipped"];

export const ALLOWED_SHIPMENT_TRANSITIONS = {
  pending: ["packed", "shipped", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["in_transit", "out_for_delivery", "delivered", "failed", "returned"],
  in_transit: ["out_for_delivery", "delivered", "failed", "returned"],
  out_for_delivery: ["delivered", "failed", "returned"],
  delivered: ["returned"],
  failed: ["packed", "shipped", "returned", "cancelled"],
  returned: [],
  cancelled: [],
};

export const createShipmentService = async (data) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const order = await findOrderByIdRepository(data.order_id, conn, {
      forUpdate: true,
    });
    if (!order) {
      throw new AppError(404, "Order not found");
    }

    if (!SHIPPABLE_ORDER_STATUSES.includes(order.order_status)) {
      throw new AppError(
        409,
        `Cannot create shipment for order in '${order.order_status}' status`,
      );
    }

    const activeExisting = await findActiveShipmentByOrderRepository(
      order.id,
      conn,
      { forUpdate: true },
    );
    if (activeExisting) {
      throw new AppError(
        409,
        "An active shipment already exists for this order",
      );
    }

    if (data.tracking_number) {
      const dupTracking = await findShipmentByTrackingNumberRepository(
        data.tracking_number,
        null,
        conn,
      );
      if (dupTracking) {
        throw new AppError(409, "Tracking number already exists");
      }
    }

    const now = new Date();
    const shippedAt = data.shipping_status === "shipped" ? now : null;

    const result = await createShipmentRepository(
      {
        orderId: order.id,
        // Always derive customer_id from the authoritative order record.
        customerId: order.customer_id,
        courierName: data.courier_name,
        trackingNumber: data.tracking_number,
        shippingStatus: data.shipping_status,
        shippedAt,
        deliveredAt: null,
      },
      conn,
    );

    const created = await findShipmentByIdRepository(result.insertId, conn);
    await conn.commit();
    return created;
  } catch (error) {
    await conn.rollback();
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Tracking number already exists");
    }
    if (!(error instanceof AppError)) {
      console.error("Create Shipment Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};

export const getAllShipmentsService = async ({
  status = null,
  orderId = null,
  page = 1,
  limit = 20,
} = {}) => {
  try {
    const offset = (page - 1) * limit;
    const { items, total } = await findShipmentsRepository({
      status,
      orderId,
      limit,
      offset,
    });

    return {
      shipments: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get All Shipments Service Error:", error.message);
    }
    throw error;
  }
};

export const getShipmentByIdService = async (id) => {
  try {
    const shipment = await findShipmentByIdRepository(id);
    if (!shipment) {
      throw new AppError(404, "Shipment not found");
    }
    return shipment;
  } catch (error) {
    if (!(error instanceof AppError)) {
      console.error("Get Shipment By ID Service Error:", error.message);
    }
    throw error;
  }
};

export const updateShipmentService = async (id, fields) => {
  try {
    const existing = await findShipmentByIdRepository(id);
    if (!existing) {
      throw new AppError(404, "Shipment not found");
    }

    if (fields.tracking_number) {
      const dup = await findShipmentByTrackingNumberRepository(
        fields.tracking_number,
        id,
      );
      if (dup) {
        throw new AppError(409, "Tracking number already exists");
      }
    }

    const result = await updateShipmentRepository(id, fields);
    const updated = await findShipmentByIdRepository(id);
    return {
      shipment: updated,
      changed: result.changedRows > 0,
    };
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "Tracking number already exists");
    }
    if (!(error instanceof AppError)) {
      console.error("Update Shipment Service Error:", error.message);
    }
    throw error;
  }
};

export const updateShipmentStatusService = async (
  id,
  { shipping_status, shipped_at, delivered_at },
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const existing = await findShipmentByIdRepository(id, conn, {
      forUpdate: true,
    });
    if (!existing) {
      throw new AppError(404, "Shipment not found");
    }

    if (shipping_status !== existing.shipping_status) {
      const allowed = ALLOWED_SHIPMENT_TRANSITIONS[existing.shipping_status] || [];
      if (!allowed.includes(shipping_status)) {
        throw new AppError(
          409,
          `Invalid shipment status transition from '${existing.shipping_status}' to '${shipping_status}'`,
        );
      }
    }

    const now = new Date();
    const fields = { shipping_status };

    let nextShippedAt =
      shipped_at !== undefined ? shipped_at : existing.shipped_at;
    let nextDeliveredAt =
      delivered_at !== undefined ? delivered_at : existing.delivered_at;

    if (shipping_status === "shipped" && !nextShippedAt) {
      nextShippedAt = now;
    }
    if (shipping_status === "delivered") {
      if (!nextDeliveredAt) nextDeliveredAt = now;
      if (!nextShippedAt) nextShippedAt = nextDeliveredAt;
    }

    if (
      nextShippedAt &&
      nextDeliveredAt &&
      new Date(nextDeliveredAt).getTime() < new Date(nextShippedAt).getTime()
    ) {
      throw new AppError(
        400,
        "delivered_at cannot be earlier than shipped_at",
      );
    }

    if (shipped_at !== undefined || nextShippedAt !== existing.shipped_at) {
      fields.shipped_at = nextShippedAt;
    }
    if (
      delivered_at !== undefined ||
      nextDeliveredAt !== existing.delivered_at
    ) {
      fields.delivered_at = nextDeliveredAt;
    }

    await updateShipmentRepository(id, fields, conn);
    const updated = await findShipmentByIdRepository(id, conn);
    await conn.commit();
    return updated;
  } catch (error) {
    await conn.rollback();
    if (error?.code === "ER_CHECK_CONSTRAINT_VIOLATED" || error?.errno === 3819) {
      throw new AppError(400, "delivered_at cannot be earlier than shipped_at");
    }
    if (!(error instanceof AppError)) {
      console.error("Update Shipment Status Service Error:", error.message);
    }
    throw error;
  } finally {
    conn.release();
  }
};
