import {
  createShipmentService,
  getAllShipmentsService,
  getShipmentByIdService,
  updateShipmentService,
  updateShipmentStatusService,
} from "../services/shipments.service.js";
import {
  validateShipmentId,
  validateCreateShipment,
  validateUpdateShipment,
  validateUpdateShipmentStatus,
  validateShipmentListQuery,
} from "../validators/shipments.validator.js";
import { AppError } from "../utils/appError.js";

const handleShipmentError = (res, error, logLabel, fallbackMessage) => {
  if (error instanceof AppError) {
    const body = { message: error.message };
    if (error.errors) body.errors = error.errors;
    return res.status(error.statusCode).json(body);
  }
  console.error(`${logLabel}:`, error.message);
  return res.status(500).json({ message: fallbackMessage });
};

export const createShipment = async (req, res) => {
  try {
    const validation = validateCreateShipment(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const shipment = await createShipmentService(validation.data);
    return res.status(201).json({
      message: "Shipment created successfully!",
      shipmentId: shipment.id,
      data: shipment,
    });
  } catch (error) {
    return handleShipmentError(
      res,
      error,
      "Create Shipment Error",
      "Failed to create shipment",
    );
  }
};

export const getAllShipments = async (req, res) => {
  try {
    const validation = validateShipmentListQuery(req.query);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await getAllShipmentsService(validation.filters);
    return res.status(200).json({
      message: "Shipments fetched successfully!",
      data: result.shipments,
      pagination: result.pagination,
    });
  } catch (error) {
    return handleShipmentError(
      res,
      error,
      "Get Shipments Error",
      "Failed to fetch shipments",
    );
  }
};

export const getShipmentById = async (req, res) => {
  try {
    const idCheck = validateShipmentId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const shipment = await getShipmentByIdService(idCheck.value);
    return res.status(200).json({
      message: "Shipment fetched successfully!",
      data: shipment,
    });
  } catch (error) {
    return handleShipmentError(
      res,
      error,
      "Get Shipment Error",
      "Failed to fetch shipment",
    );
  }
};

export const updateShipment = async (req, res) => {
  try {
    const idCheck = validateShipmentId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateUpdateShipment(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await updateShipmentService(idCheck.value, validation.data);
    return res.status(200).json({
      message: result.changed
        ? "Shipment updated successfully!"
        : "Shipment already up to date",
      data: result.shipment,
      changed: result.changed,
    });
  } catch (error) {
    return handleShipmentError(
      res,
      error,
      "Update Shipment Error",
      "Failed to update shipment",
    );
  }
};

export const updateShipmentStatus = async (req, res) => {
  try {
    const idCheck = validateShipmentId(req.params.id);
    if (!idCheck.isValid) {
      return res.status(400).json({ message: idCheck.error });
    }

    const validation = validateUpdateShipmentStatus(req.body);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const shipment = await updateShipmentStatusService(
      idCheck.value,
      validation.data,
    );
    return res.status(200).json({
      message: "Shipment status updated successfully!",
      data: shipment,
    });
  } catch (error) {
    return handleShipmentError(
      res,
      error,
      "Update Shipment Status Error",
      "Failed to update shipment status",
    );
  }
};
