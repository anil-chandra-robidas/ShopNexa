import { getDashboardSummaryService } from "../services/dashboard.service.js";
import { parsePositiveInt } from "../utils/appError.js";

const DEFAULT_LOW_STOCK_THRESHOLD = 10;
const MAX_LOW_STOCK_THRESHOLD = 1000;

export const getDashboardSummary = async (req, res) => {
  try {
    let lowStockThreshold = DEFAULT_LOW_STOCK_THRESHOLD;

    if (
      req.query.low_stock_threshold !== undefined &&
      req.query.low_stock_threshold !== ""
    ) {
      const parsed = parsePositiveInt(req.query.low_stock_threshold);
      if (parsed === null || parsed > MAX_LOW_STOCK_THRESHOLD) {
        return res.status(400).json({
          message: `low_stock_threshold must be an integer between 1 and ${MAX_LOW_STOCK_THRESHOLD}`,
        });
      }
      lowStockThreshold = parsed;
    }

    const summary = await getDashboardSummaryService({ lowStockThreshold });
    return res.status(200).json({
      message: "Dashboard summary fetched successfully!",
      data: summary,
    });
  } catch (error) {
    console.error("Dashboard Summary Error:", error.message);
    return res.status(500).json({
      message: "Failed to fetch dashboard summary",
    });
  }
};
