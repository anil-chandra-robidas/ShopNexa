import React from "react";

export const DataTable = ({
  caption,
  columns = [],
  children,
  className = "",
}) => (
  <div className={`hidden overflow-x-auto md:block ${className}`}>
    <table className="w-full text-left text-sm">
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        <tr>
          {columns.map((col) => (
            <th
              key={col.key || col.label}
              scope="col"
              className={`whitespace-nowrap py-3 pr-4 first:pl-3 last:pr-3 ${
                col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"
              } ${col.className || ""}`}
            >
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">{children}</tbody>
    </table>
  </div>
);

export default DataTable;
