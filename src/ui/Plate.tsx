"use client";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { outline } from "@/engine/stage";
import { rtl } from "@/i18n";

/** A direction sign in the shape of the captions, as large as what stands on it. */
export function Plate({ children, className = "", deep = 40 }: { children: ReactNode; className?: string; deep?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([entry]) => setSize({ w: entry.borderBoxSize[0].inlineSize, h: entry.borderBoxSize[0].blockSize }));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  const drawn = size ? outline("signpost", rtl() ? "right" : "left", size.w, size.h, size.h / 2, 1.3, Math.min(deep, size.w * 0.055)) : null;
  return (
    <div ref={box} className={`pointed ${className}`} data-drawn={drawn ? "" : undefined}>
      {drawn ? (
        <svg className="pointed-plate" aria-hidden="true">
          <path className="pointed-shape" d={drawn.shape} />
          <path className="pointed-line" d={drawn.line} />
        </svg>
      ) : null}
      {children}
    </div>
  );
}
