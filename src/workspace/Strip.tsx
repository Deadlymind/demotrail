"use client";
import { Plus } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { type Survey, waysOf } from "@/engine/ways";
import { rtl, t } from "@/i18n";
import { nameOf } from "@/ui/RouteMap";
import type { Tour } from "./useTour";

/** How high the road to another stop rises above the line. */
const lift = (from: number, to: number) => Math.min(30, 10 + 5 * Math.abs(to - from));

/** All stops in their order, like the line above the doors of a train. Roads that skip stops or lead back run above it. */
export function Strip({ tour, found, onAdd }: { tour: Tour; found: Survey; onAdd: () => void }) {
  const { trail, at, untouched } = tour;
  const { screens } = trail;
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ from: number; gap: number } | null>(null);
  const start = useRef<{ index: number; x: number } | null>(null);
  const dragged = useRef(false);

  const { joined, jumps } = useMemo(() => {
    const ways = waysOf(screens).filter((way) => way.to >= 0 && way.to !== way.from);
    const unique = [...new Map(ways.map((way) => [`${way.from}>${way.to}`, way])).values()];
    return { joined: new Set(unique.filter((way) => way.to === way.from + 1).map((way) => way.from)), jumps: unique.filter((way) => way.to !== way.from + 1) };
  }, [screens]);

  // The chosen stop comes into view without moving the page.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new stop also changes how far there is to scroll
  useEffect(() => {
    const stop = list.current?.children[at] as HTMLElement | undefined;
    if (!stop || !box.current) return;
    const [outer, inner] = [box.current.getBoundingClientRect(), stop.getBoundingClientRect()];
    if (inner.left < outer.left + 24 || inner.right > outer.right - 24) box.current.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2, behavior: "smooth" });
  }, [at, screens.length]);

  const gapAt = (x: number) => {
    const rect = list.current?.getBoundingClientRect();
    // Measured on a stop, because a short line does not fill its room.
    const wide = list.current?.firstElementChild?.getBoundingClientRect().width;
    if (!rect || !wide) return 0;
    const along = rtl() ? rect.right - x : x - rect.left;
    return Math.max(0, Math.min(screens.length, Math.round(along / wide)));
  };
  const grab = (event: PointerEvent, index: number) => {
    // A finger scrolls the line. Moving a stop with it is what the buttons in the panel are for.
    if (event.button || event.pointerType === "touch") return;
    start.current = { index, x: event.clientX };
    dragged.current = false;
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    if (!from) return;
    // Let go somewhere else before it was a drag: the stop does not stick to the pointer.
    if (!event.buttons) return drop(false);
    if (!drag && Math.abs(event.clientX - from.x) < 8) return;
    if (!drag) event.currentTarget.setPointerCapture(event.pointerId);
    dragged.current = true;
    setDrag({ from: from.index, gap: gapAt(event.clientX) });
  };
  const drop = (moves: boolean) => {
    if (drag && moves) {
      const to = drag.gap > drag.from ? drag.gap - 1 : drag.gap;
      if (to !== drag.from) tour.move(drag.from, to);
    }
    start.current = null;
    setDrag(null);
    // The click that belongs to this drag comes at once, a later one counts again.
    setTimeout(() => {
      dragged.current = false;
    });
  };
  const press = (event: KeyboardEvent, index: number) => {
    const step = { ArrowRight: rtl() ? -1 : 1, ArrowLeft: rtl() ? 1 : -1 }[event.key];
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (step) {
      const to = index + step;
      if (to < 0 || to >= screens.length) return;
      if (event.shiftKey) tour.move(index, to);
      else tour.select(to);
      requestAnimationFrame(() => (list.current?.children[to]?.querySelector("button") as HTMLElement | null)?.focus({ preventScroll: true }));
    } else if (event.key === "Delete" || event.key === "Backspace") {
      tour.remove(index);
      requestAnimationFrame(() => (list.current?.querySelector("[aria-current]") as HTMLElement | null)?.focus({ preventScroll: true }));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <nav className="strip on-blue" aria-label={t("Stops of this tour")}>
      <div ref={box} className="strip-box">
        <div className="strip-field" data-jumps={jumps.length > 0 || undefined} data-note={untouched || undefined} style={{ "--all": screens.length } as CSSProperties}>
          {jumps.length ? (
            <svg className="strip-jumps" viewBox={`0 0 ${screens.length * 100} 40`} preserveAspectRatio="none" aria-hidden="true">
              {jumps.map(({ from, to }) => {
                const side = to > from ? 1 : -1;
                const [x1, x2] = [from * 100 + 50 + side * 9, to * 100 + 50 - side * 9].map((x) => (rtl() ? screens.length * 100 - x : x));
                const top = 38 - lift(from, to) * 1.3;
                return <path key={`${from}>${to}`} data-back={to < from || undefined} d={`M${x1} 38C${x1} ${top} ${x2} ${top} ${x2} 38`} />;
              })}
            </svg>
          ) : null}
          {jumps.map(({ from, to }) => (
            <i key={`${from}>${to}`} className="strip-arrow" aria-hidden="true" style={{ "--to": to, "--side": to > from ? -1 : 1 } as CSSProperties} />
          ))}
          <ol ref={list}>
            {screens.map((screen, index) => (
              <li key={screen.id} data-joined={joined.has(index) || undefined} data-last={index === screens.length - 1 || undefined} data-lost={!found.reached[index] || undefined} data-dragged={drag?.from === index || undefined}>
                <button
                  type="button"
                  aria-current={index === at ? "step" : undefined}
                  title={nameOf(screen, index)}
                  onClick={() => dragged.current || tour.select(index)}
                  onPointerDown={(event) => grab(event, index)}
                  onPointerMove={move}
                  onPointerUp={() => drop(true)}
                  onPointerCancel={() => drop(false)}
                  onKeyDown={(event) => press(event, index)}
                >
                  <i className="strip-dot" aria-hidden="true" />
                  <span className="strip-plate">
                    <span className="strip-picture">
                      {/* biome-ignore lint/performance/noImgElement: the visitor's own picture, already on this device */}
                      <img src={screen.src} alt="" draggable={false} />
                      {screen.covers.map((cover, one) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: covers have no name of their own
                        <i key={one} style={{ left: `${cover.x}%`, top: `${cover.y}%`, width: `${cover.w}%`, height: `${cover.h}%` }} />
                      ))}
                    </span>
                  </span>
                  <span className="strip-name" data-user-content="" dir="auto">
                    {nameOf(screen, index)}
                  </span>
                  {found.reached[index] ? null : <span className="unseen">{t("Nobody gets here")}</span>}
                </button>
              </li>
            ))}
            <li className="strip-add">
              <button type="button" onClick={onAdd}>
                <span className="strip-plate">
                  <Plus size={28} strokeWidth={3} aria-hidden="true" />
                </span>
                <span className="strip-name">{t("Add screens")}</span>
              </button>
            </li>
            {untouched ? <li className="strip-note">{t("Your first images will replace this sample.")}</li> : null}
          </ol>
          {drag ? <b className="strip-gap" style={{ "--gap": drag.gap } as CSSProperties} /> : null}
        </div>
      </div>
    </nav>
  );
}
