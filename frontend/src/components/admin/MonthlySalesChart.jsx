import React, { useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { formatCurrency } from "../../utils/format.js";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatMonthLabel = (ym = "") => {
  const parts = String(ym).split("-");
  if (parts.length !== 2) return ym;
  const year = parts[0].slice(-2);
  const monthIdx = Number(parts[1]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return ym;
  return `${MONTH_SHORT[monthIdx]} '${year}`;
};

const formatCompactCurrency = (amount) => {
  const n = Number(amount) || 0;
  if (n >= 1_000_000) return `৳${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `৳${(n / 1_000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return `৳${Math.round(n)}`;
};

export const MonthlySalesChart = ({ data = [] }) => {
  const stats = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) {
      return { maxRevenue: 0, totalRevenue: 0, totalOrders: 0, peakMonth: null };
    }
    let totalRevenue = 0;
    let totalOrders = 0;
    let peakMonth = null;
    for (const item of data) {
      const rev = Number(item.revenue) || 0;
      const ord = Number(item.order_count) || 0;
      totalRevenue += rev;
      totalOrders += ord;
      if (!peakMonth || rev > peakMonth.revenue) {
        peakMonth = { month: item.month, revenue: rev, order_count: ord };
      }
    }
    return {
      maxRevenue: peakMonth ? peakMonth.revenue : 0,
      totalRevenue,
      totalOrders,
      peakMonth,
    };
  }, [data]);

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-12 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 ring-1 ring-inset ring-slate-200">
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-slate-800">No monthly sales recorded yet</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Revenue bars will appear here automatically once orders are paid or delivered via COD
          within the last 12 UTC months.
        </p>
      </div>
    );
  }

  const chartHeight = 192;
  const scaleMax = Math.max(stats.maxRevenue, 1);
  const midValue = scaleMax / 2;

  return (
    <div className="space-y-5">
      {/* Inline Summary Strip (strictly computed from backend monthly_sales array) */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-4 sm:grid-cols-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            12-Month Revenue
          </p>
          <p className="mt-0.5 truncate text-base font-bold tabular-nums text-slate-900">
            {formatCurrency(stats.totalRevenue)}
          </p>
        </div>
        <div className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Orders in Window
          </p>
          <p className="mt-0.5 text-base font-bold tabular-nums text-slate-900">
            {stats.totalOrders}
          </p>
        </div>
        <div className="min-w-0 sm:border-l sm:border-slate-200 sm:pl-4">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Peak Month
          </p>
          <p className="mt-0.5 truncate text-base font-bold tabular-nums text-indigo-700">
            {stats.peakMonth && stats.peakMonth.revenue > 0
              ? `${formatMonthLabel(stats.peakMonth.month)} · ${formatCompactCurrency(stats.peakMonth.revenue)}`
              : "—"}
          </p>
        </div>
      </div>

      {/* Bar Chart Area */}
      <div className="w-full overflow-x-auto pb-1">
        <div className="flex min-w-0 gap-2 pt-4 sm:gap-3">
          <div
            className="flex shrink-0 flex-col justify-between pb-14 text-right text-[11px] font-medium tabular-nums text-slate-500"
            aria-hidden="true"
            style={{ height: `${chartHeight + 56}px` }}
          >
            <span>{formatCompactCurrency(scaleMax)}</span>
            <span>{formatCompactCurrency(midValue)}</span>
            <span>৳0</span>
          </div>

          <div className="relative min-w-0 flex-1">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 flex flex-col justify-between"
              style={{ height: `${chartHeight}px` }}
              aria-hidden="true"
            >
              <div className="border-t border-dashed border-slate-200" />
              <div className="border-t border-dashed border-slate-200" />
              <div className="border-t border-slate-300" />
            </div>

            <div className="relative flex items-end gap-2 sm:gap-3" role="list" aria-label="Monthly sales bars">
              {data.map((item) => {
                const rev = Number(item.revenue) || 0;
                const ord = Number(item.order_count) || 0;
                const isPeak = stats.peakMonth && stats.peakMonth.month === item.month && rev > 0;
                const heightPx =
                  rev > 0 ? Math.max(Math.round((rev / scaleMax) * chartHeight), 12) : 4;

                return (
                  <div
                    key={item.month}
                    role="listitem"
                    className="group relative flex min-w-11 flex-1 flex-col items-center"
                  >
                    <div
                      className="relative flex w-full items-end justify-center"
                      style={{ height: `${chartHeight}px` }}
                    >
                      <div
                        role="tooltip"
                        className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-center text-[11px] text-white shadow-lg group-hover:block group-focus-within:block"
                      >
                        <p className="font-semibold">{item.month}</p>
                        <p className="tabular-nums text-indigo-200">{formatCurrency(rev)}</p>
                        <p className="text-slate-300">
                          {ord} {ord === 1 ? "order" : "orders"}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={`${item.month}: ${formatCurrency(rev)}, ${ord} ${ord === 1 ? "order" : "orders"}`}
                        className={`w-full max-w-14 rounded-t-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
                          rev === 0
                            ? "bg-slate-200/80 hover:bg-slate-300"
                            : isPeak
                              ? "bg-gradient-to-t from-indigo-700 to-indigo-500 hover:from-indigo-800 hover:to-indigo-600"
                              : "bg-indigo-300/90 hover:bg-indigo-500"
                        }`}
                        style={{ height: `${heightPx}px` }}
                      />
                    </div>

                    <div className="mt-2 h-12 text-center">
                      <p className={`whitespace-nowrap text-[11px] font-semibold sm:text-xs ${isPeak ? "text-indigo-700" : "text-slate-700"}`}>
                        {formatMonthLabel(item.month)}
                      </p>
                      <p className="whitespace-nowrap text-[11px] tabular-nums text-slate-500">
                        {formatCompactCurrency(rev)}
                      </p>
                      <p className="whitespace-nowrap text-[10px] tabular-nums text-slate-500">
                        {ord} {ord === 1 ? "ord" : "ords"}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MonthlySalesChart;
