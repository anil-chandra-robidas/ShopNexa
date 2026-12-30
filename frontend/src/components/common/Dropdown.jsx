import React, { useEffect, useRef, useState } from "react";

export const Dropdown = ({
  trigger,
  children,
  align = "right",
  menuLabel = "Options menu",
  className = "",
  menuClassName = "w-56",
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      {typeof trigger === "function"
        ? trigger({ open, toggle: () => setOpen((o) => !o), close })
        : trigger}

      {open && (
        <div
          role="menu"
          aria-label={menuLabel}
          className={`animate-fade-in absolute z-50 mt-2 ${
            align === "left" ? "left-0" : "right-0"
          } ${menuClassName} rounded-xl border border-[#e6e8ef] bg-white p-1.5 shadow-[var(--shadow-popover)]`}
        >
          {typeof children === "function" ? children({ close }) : children}
        </div>
      )}
    </div>
  );
};

export default Dropdown;
