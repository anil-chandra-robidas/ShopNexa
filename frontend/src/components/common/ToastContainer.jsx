import React, { useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { removeToast } from "../../features/ui/toastSlice.js";

const TOAST_STYLES = {
  success: {
    container: "border-emerald-200 bg-white text-slate-900",
    icon: CheckCircle2,
    iconColor: "text-emerald-600",
  },
  error: {
    container: "border-rose-200 bg-white text-slate-900",
    icon: AlertCircle,
    iconColor: "text-rose-600",
  },
  info: {
    container: "border-indigo-200 bg-white text-slate-900",
    icon: Info,
    iconColor: "text-indigo-600",
  },
};

const ToastItem = ({ item }) => {
  const dispatch = useDispatch();
  const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
  const Icon = style.icon;

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(removeToast(item.id));
    }, item.duration || 4000);
    return () => clearTimeout(timer);
  }, [dispatch, item.id, item.duration]);

  return (
    <div
      role="status"
      className={`animate-fade-in flex w-full max-w-sm items-start gap-3 rounded-xl border p-3.5 shadow-[var(--shadow-popover)] ${style.container}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} aria-hidden="true" />
      <p className="flex-1 text-sm font-medium text-slate-800">{item.message}</p>
      <button
        type="button"
        onClick={() => dispatch(removeToast(item.id))}
        aria-label="Dismiss notification"
        className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export const ToastContainer = () => {
  const items = useSelector((state) => state.toast.items);
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
    >
      {items.map((item) => (
        <div key={item.id} className="pointer-events-auto">
          <ToastItem item={item} />
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
