import { checkoutService } from "../services/checkout.service.js";
import { validateCheckout } from "../validators/orders.validator.js";
import { AppError } from "../utils/appError.js";

export const checkout = async (req, res) => {
  try {
    const validation = validateCheckout(req.body, req.headers);
    if (!validation.isValid) {
      return res.status(400).json({
        message: "Validation failed",
        errors: validation.errors,
      });
    }

    const result = await checkoutService(req.user.id, validation.data);

    return res.status(result.idempotentReplay ? 200 : 201).json({
      message: result.idempotentReplay
        ? "Order already created for this Idempotency-Key"
        : "Order placed successfully!",
      idempotentReplay: result.idempotentReplay,
      data: result.order,
    });
  } catch (error) {
    if (error instanceof AppError) {
      const body = { message: error.message };
      if (error.errors) {
        body.errors = error.errors;
      }
      return res.status(error.statusCode).json(body);
    }

    console.error("Checkout Error:", error.message);
    return res.status(500).json({
      message: "Failed to complete checkout",
    });
  }
};
