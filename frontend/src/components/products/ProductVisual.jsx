import React, { useEffect, useState } from "react";
import {
  ShoppingBag,
  Cpu,
  Mouse,
  Smartphone,
  Watch,
  Headphones,
  Box,
  Shirt,
} from "lucide-react";

// Restrained commercial studio tones — cohesive slate, indigo, and soft neutral surfaces.
const PALETTES = [
  {
    surface: "bg-gradient-to-br from-slate-50 via-[#f2f4fa] to-indigo-50/70 ring-[#e6e8ef]",
    pedestal: "bg-white/90 text-indigo-600 ring-indigo-500/12 shadow-[0_8px_20px_-8px_rgba(79,70,229,0.2)]",
    tag: "text-slate-500/80",
  },
  {
    surface: "bg-gradient-to-br from-[#f8f9fb] via-slate-50 to-slate-100/90 ring-[#e6e8ef]",
    pedestal: "bg-white/95 text-slate-700 ring-slate-900/8 shadow-[0_8px_20px_-8px_rgba(15,23,42,0.16)]",
    tag: "text-slate-500/80",
  },
  {
    surface: "bg-gradient-to-br from-indigo-50/50 via-[#f6f7fb] to-violet-50/60 ring-[#e3e6f2]",
    pedestal: "bg-white/90 text-violet-600 ring-violet-500/12 shadow-[0_8px_20px_-8px_rgba(109,40,217,0.18)]",
    tag: "text-slate-500/80",
  },
  {
    surface: "bg-gradient-to-br from-[#f5f8fc] via-slate-50 to-sky-50/50 ring-[#e2e8f0]",
    pedestal: "bg-white/92 text-slate-800 ring-sky-900/8 shadow-[0_8px_20px_-8px_rgba(14,116,144,0.15)]",
    tag: "text-slate-500/80",
  },
];

const pickIcon = (name = "") => {
  const lower = String(name).toLowerCase();
  if (lower.includes("mouse")) return Mouse;
  if (lower.includes("phone") || lower.includes("mobile")) return Smartphone;
  if (lower.includes("watch")) return Watch;
  if (lower.includes("headphone") || lower.includes("audio")) return Headphones;
  if (lower.includes("wood") || lower.includes("shirt") || lower.includes("wear"))
    return Shirt;
  if (lower.includes("tech") || lower.includes("gaming") || lower.includes("laptop") || lower.includes("keyboard"))
    return Cpu;
  if (lower.includes("box") || lower.includes("test")) return Box;
  return ShoppingBag;
};

const isSafeImageUrl = (url) => {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
};

// Supports an existing product image URL when present and falls back cleanly
// to a studio-staged category icon placeholder (current schema stores no image URLs).
export const ProductVisual = ({
  name = "",
  id = 0,
  imageUrl = "",
  alt = "",
  size = "card",
  className = "",
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const Icon = pickIcon(name);
  const palette = PALETTES[Math.abs(Number(id) || name.length) % PALETTES.length];
  const isCompact = size === "thumb" || size === "xs";

  const iconSize =
    size === "detail"
      ? "h-14 w-14 sm:h-16 sm:w-16"
      : size === "thumb"
        ? "h-5 w-5"
        : size === "xs"
          ? "h-4.5 w-4.5"
          : "h-9 w-9";

  const pedestalSize =
    size === "detail"
      ? "h-28 w-28 sm:h-36 sm:w-36 rounded-3xl"
      : "h-[74px] w-[74px] rounded-2xl";

  const heightClass =
    size === "detail"
      ? "h-72 sm:h-96"
      : size === "thumb"
        ? "h-14 w-14"
        : size === "xs"
          ? "h-11 w-11"
          : "h-48";

  const showImage = isSafeImageUrl(imageUrl) && !imgFailed;

  if (showImage) {
    return (
      <div
        className={`overflow-hidden rounded-xl bg-slate-100 ring-1 ring-inset ring-slate-200/80 ${heightClass} ${className}`}
      >
        <img
          src={imageUrl.trim()}
          alt={alt || name || "Product thumbnail"}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  if (isCompact) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden rounded-xl ring-1 ring-inset ${palette.surface} ${heightClass} ${className}`}
        aria-hidden="true"
      >
        <div className={`flex h-full w-full items-center justify-center ${palette.pedestal} rounded-xl bg-transparent shadow-none ring-0`}>
          <Icon className={`${iconSize} stroke-[1.6]`} />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-xl ring-1 ring-inset ${palette.surface} ${heightClass} ${className}`}
      aria-hidden="true"
    >
      {/* Subtle architectural dot backdrop */}
      <div className="bg-dots-subtle pointer-events-none absolute inset-0 opacity-65" />

      {/* Center studio pedestal */}
      <div className="relative flex flex-col items-center gap-3">
        <div
          className={`flex items-center justify-center ring-1 ring-inset backdrop-blur-xs transition-transform duration-300 group-hover:-translate-y-0.5 ${pedestalSize} ${palette.pedestal}`}
        >
          <Icon className={`${iconSize} stroke-[1.45]`} />
        </div>
        {size === "detail" && (
          <span className="rounded-full bg-white/85 px-3 py-1 text-[11px] font-medium tracking-wide text-slate-600 ring-1 ring-inset ring-slate-200/80 backdrop-blur-xs">
            Catalog Studio Preview
          </span>
        )}
      </div>

      {/* Subtle catalog label */}
      {size === "card" && Number(id) > 0 && (
        <span
          className={`pointer-events-none absolute bottom-2.5 left-3 font-mono text-[10px] font-medium ${palette.tag}`}
        >
          #{id}
        </span>
      )}
    </div>
  );
};

export default ProductVisual;
