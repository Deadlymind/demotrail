"use client";
import { type ReactNode, useId, useRef } from "react";
import "./dialog.css";

/** A button with a small sheet beside it. A click elsewhere or Escape closes it. */
export function Popover({ button, label, className = "button bare", onClose, children }: { button: ReactNode; label?: string; className?: string; onClose?: () => void; children: ReactNode }) {
  const id = useId();
  const sheet = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const place = () => {
    const box = opener.current?.getBoundingClientRect();
    if (!box || !sheet.current) return;
    const { offsetWidth: width, offsetHeight: height } = sheet.current;
    const below = box.bottom + 8 + height <= innerHeight;
    sheet.current.style.top = `${Math.max(8, below ? box.bottom + 8 : box.top - 8 - height)}px`;
    sheet.current.style.left = `${Math.min(Math.max(8, box.left), innerWidth - width - 8)}px`;
  };
  return (
    <>
      <button ref={opener} type="button" className={className} popoverTarget={id} aria-label={label} title={label}>
        {button}
      </button>
      <div ref={sheet} id={id} popover="auto" className="sheet" onToggle={(event) => (event.newState === "open" ? place() : onClose?.())}>
        {children}
      </div>
    </>
  );
}
