import React from "react";

const Pulse = ({ className = "" }) => (
  <div className={`animate-pulse rounded-md bg-slate-200/80 ${className}`} aria-hidden="true" />
);

export const ProductGridSkeleton = ({ count = 8, className = "" }) => (
  <div
    role="status"
    aria-label="Loading products"
    className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 ${className}`}
  >
    <span className="sr-only">Loading products...</span>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="overflow-hidden rounded-2xl border border-[#e6e8ef] bg-white p-3"
        aria-hidden="true"
      >
        <Pulse className="h-48 w-full rounded-xl bg-slate-100" />
        <div className="mt-4 space-y-2.5 px-1 pb-1">
          <div className="flex items-center justify-between gap-2">
            <Pulse className="h-3.5 w-20 bg-slate-100" />
            <Pulse className="h-5 w-16 rounded-full bg-slate-100" />
          </div>
          <Pulse className="h-4 w-4/5" />
          <div className="flex items-center justify-between pt-2">
            <Pulse className="h-5 w-24" />
            <Pulse className="h-8 w-16 rounded-lg bg-slate-100" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const TableSkeleton = ({ rows = 5, columns = 5, mobileCards = 4, label = "Loading data..." }) => (
  <section
    role="status"
    aria-label={label}
    className="rounded-2xl border border-[#e6e8ef] bg-white p-4 shadow-[var(--shadow-card)] sm:p-6"
  >
    <span className="sr-only">{label}</span>
    <div className="mb-4 flex items-center justify-between gap-3" aria-hidden="true">
      <div className="flex items-center gap-2.5">
        <Pulse className="h-5 w-36" />
        <Pulse className="h-5 w-10 rounded-full bg-slate-100" />
      </div>
      <Pulse className="h-4 w-24 bg-slate-100" />
    </div>

    <div className="space-y-3 md:hidden" aria-hidden="true">
      {Array.from({ length: mobileCards }).map((_, idx) => (
        <div key={idx} className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <Pulse className="h-4 w-1/2" />
            <Pulse className="h-5 w-16 rounded-full bg-slate-100" />
          </div>
          <Pulse className="h-3.5 w-3/4 bg-slate-100" />
          <div className="flex items-center justify-between pt-1">
            <Pulse className="h-4 w-20" />
            <Pulse className="h-8 w-24 rounded-lg bg-slate-100" />
          </div>
        </div>
      ))}
    </div>

    <div className="hidden overflow-hidden md:block" aria-hidden="true">
      <div className="border-b border-slate-200 bg-slate-50/70 px-3 py-3">
        <Pulse className="h-3 w-full max-w-lg" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="flex items-center justify-between gap-4 px-3 py-3.5">
            {Array.from({ length: columns }).map((__, cIdx) => (
              <Pulse
                key={cIdx}
                className={cIdx === 0 ? "h-4 w-40" : cIdx === columns - 1 ? "h-8 w-20 rounded-lg bg-slate-100" : "h-4 w-24 bg-slate-100"}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  </section>
);

export const DashboardSkeleton = () => (
  <div role="status" aria-label="Loading dashboard metrics" className="space-y-6">
    <span className="sr-only">Loading dashboard metrics...</span>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-[#e6e8ef] bg-white p-5">
          <div className="flex items-start justify-between">
            <div className="space-y-2.5">
              <Pulse className="h-3 w-24 bg-slate-100" />
              <Pulse className="h-7 w-28" />
              <Pulse className="h-3 w-32 bg-slate-100" />
            </div>
            <Pulse className="h-10 w-10 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-[#e6e8ef] bg-white p-5">
          <Pulse className="h-3 w-20 bg-slate-100" />
          <Pulse className="mt-2 h-6 w-16" />
        </div>
      ))}
    </div>
    <div className="rounded-2xl border border-[#e6e8ef] bg-white p-6" aria-hidden="true">
      <Pulse className="h-5 w-48" />
      <Pulse className="mt-4 h-56 w-full rounded-xl bg-slate-100" />
    </div>
  </div>
);

export const ProductDetailSkeleton = () => (
  <div role="status" aria-label="Loading product details" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
    <span className="sr-only">Loading product details...</span>
    <Pulse className="mb-6 h-4 w-48 bg-slate-100" />
    <div className="grid grid-cols-1 gap-10 rounded-2xl border border-[#e6e8ef] bg-white p-6 sm:p-8 lg:grid-cols-12" aria-hidden="true">
      <Pulse className="h-72 rounded-2xl bg-slate-100 sm:h-96 lg:col-span-5" />
      <div className="space-y-4 lg:col-span-7">
        <div className="flex gap-2">
          <Pulse className="h-6 w-24 rounded-full bg-slate-100" />
          <Pulse className="h-6 w-20 rounded-full bg-slate-100" />
        </div>
        <Pulse className="h-9 w-3/4" />
        <Pulse className="h-10 w-40" />
        <Pulse className="h-24 w-full rounded-xl bg-slate-100" />
        <div className="flex gap-3 pt-2">
          <Pulse className="h-12 w-32 rounded-xl bg-slate-100" />
          <Pulse className="h-12 w-48 rounded-xl" />
        </div>
      </div>
    </div>
  </div>
);

export default {
  ProductGridSkeleton,
  TableSkeleton,
  DashboardSkeleton,
  ProductDetailSkeleton,
};
