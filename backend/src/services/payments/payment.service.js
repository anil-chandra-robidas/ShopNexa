import { createPaymentRepository } from "../../repositories/payments.repository.js";
import { AppError } from "../../utils/appError.js";

// Extensible payment provider registry.
// Only COD is enabled initially. Future gateways (bkash, nagad, sslcommerz, stripe)
// can register real gateway adapters here without modifying checkout transaction logic.
// Never store card numbers or CVV, and never fake online payment success.

const createCodPayment = async ({ orderId, amount }, conn) => {
  const result = await createPaymentRepository(
    {
      orderId,
      paymentMethod: "cod",
      transactionId: null,
      amount,
      paymentStatus: "pending",
    },
    conn,
  );

  return {
    id: result.insertId,
    payment_method: "cod",
    payment_status: "pending",
    amount,
  };
};

const PAYMENT_HANDLERS = {
  cod: createCodPayment,
};

export const SUPPORTED_PAYMENT_METHODS = Object.keys(PAYMENT_HANDLERS);

export const initiatePaymentInTransaction = async (
  { paymentMethod = "cod", orderId, amount },
  conn,
) => {
  const handler = PAYMENT_HANDLERS[paymentMethod];
  if (!handler) {
    throw new AppError(400, `Unsupported payment method: ${paymentMethod}`);
  }

  return handler({ orderId, amount }, conn);
};
