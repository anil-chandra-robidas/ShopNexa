import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const getVisiblePages = (page, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) pages.push("ellipsis-left");
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < totalPages - 1) pages.push("ellipsis-right");
  pages.push(totalPages);
  return pages;
};

export const Pagination = ({ page, totalPages, total, pageSize, onPageChange }) => {
  if (!totalPages || totalPages <= 1) return null;

  const canPrev = page > 1;
  const canNext = page < totalPages;
  const pages = getVisiblePages(page, totalPages);

  const hasRange = typeof total === "number" && total > 0 && typeof pageSize === "number" && pageSize > 0;
  const rangeStart = hasRange ? (page - 1) * pageSize + 1 : 0;
  const rangeEnd = hasRange ? Math.min(total, page * pageSize) : 0;

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row"
    >
      <p className="text-xs text-slate-500">
        {hasRange ? (
          <>
            Showing <span className="font-semibold tabular-nums text-slate-700">{rangeStart}–{rangeEnd}</span> of{" "}
            <span className="font-semibold tabular-nums text-slate-700">{total}</span> items
          </>
        ) : (
          <>
            Page <span className="font-semibold tabular-nums text-slate-700">{page}</span> of{" "}
            <span className="font-semibold tabular-nums text-slate-700">{totalPages}</span>
            {typeof total === "number" && (
              <>
                {" "}
                · <span className="font-semibold tabular-nums text-slate-700">{total}</span> total item(s)
              </>
            )}
          </>
        )}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button
          type="button"
          disabled={!canPrev}
          aria-label="Go to previous page"
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-[10px] border border-[#d5d9e2] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[var(--shadow-xs-soft)] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((item) => {
            if (typeof item !== "number") {
              return (
                <span key={item} aria-hidden="true" className="px-1.5 text-xs text-slate-400">
                  …
                </span>
              );
            }
            const isCurrent = item === page;
            return (
              <button
                key={item}
                type="button"
                aria-label={`Go to page ${item}`}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => {
                  if (!isCurrent) onPageChange(item);
                }}
                className={`min-w-8 rounded-[10px] px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isCurrent
                    ? "bg-indigo-600 text-white shadow-[var(--shadow-button-primary)]"
                    : "border border-[#d5d9e2] bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!canNext}
          aria-label="Go to next page"
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-[10px] border border-[#d5d9e2] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-[var(--shadow-xs-soft)] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};

export default Pagination;
