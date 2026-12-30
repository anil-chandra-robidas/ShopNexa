import React from "react";
import { Loader2 } from "lucide-react";

export const Spinner = ({ label = "Loading...", fullPage = false }) => {
  const inner = (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-500">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" aria-hidden="true" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );

  if (fullPage) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        {inner}
      </div>
    );
  }
  return inner;
};

export default Spinner;
