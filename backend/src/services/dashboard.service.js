import {
  getDashboardSummaryMetricsRepository,
  getLowStockProductsRepository,
  getRecentOrdersRepository,
  getMonthlySalesSummaryRepository,
} from "../repositories/dashboard.repository.js";

export const getDashboardSummaryService = async ({
  lowStockThreshold = 10,
} = {}) => {
  const [metrics, lowStockProducts, recentOrders, monthlySales] =
    await Promise.all([
      getDashboardSummaryMetricsRepository(),
      getLowStockProductsRepository(lowStockThreshold, 10),
      getRecentOrdersRepository(10),
      getMonthlySalesSummaryRepository(12),
    ]);

  return {
    ...metrics,
    low_stock_threshold: lowStockThreshold,
    low_stock_products: lowStockProducts,
    recent_orders: recentOrders,
    monthly_sales: monthlySales,
  };
};
