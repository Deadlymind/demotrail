"use client";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { type Size, sizeOf } from "@/engine/pictures";
import { isLong } from "@/engine/stage";
import { type Cover, type CoverKind, clamp, fitCover } from "@/engine/trail";
import { t } from "@/i18n";
import { CoverBox } from "@/ui/CoverBox";
import type { Tour } from "./useTour";

/** The original picture with the covers on it. Dragging over a free place makes a new one. */
export function CoverStage({ tour, kind }: { tour: Tour; kind: CoverKind }) {
  const { screen, cover: chosen } = tour;
  const src = screen?.src ?? "";
  const room = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState<Size | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [draft, setDraft] = useState<Cover | null>(null);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!room.current) return;
    const watch = new ResizeObserver(([entry]) => setSpace({ w: entry.contentRect.width, h: entry.contentRect.height }));
    watch.observe(room.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    if (src) void sizeOf(src).then((found) => active && setSize(found), () => undefined);
    return () => {
      active = false;
    };
  }, [src]);

  const placeOf = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: clamp(((event.clientX - box.left) / box.width) * 100, 0, 100), y: clamp(((event.clientY - box.top) / box.height) * 100, 0, 100) };
  };
  const begin = (event: PointerEvent<HTMLElement>) => {
    if (event.button || start.current) return;
    event.preventDefault();
    start.current = { id: event.pointerId, ...placeOf(event) };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (chosen >= 0) tour.select(tour.at);
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    if (from?.id !== event.pointerId) return;
    const to = placeOf(event);
    setDraft({ x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y), kind });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    start.current = null;
    setDraft(null);
    if (from?.id !== event.pointerId || event.type === "pointercancel") return;
    // A click without a pull puts down a cover of a handy size.
    const isPull = draft && draft.w > 0.8 && draft.h > 0.8;
    if (isPull) tour.addCover(fitCover(draft));
    else if (chosen < 0) tour.addCover(fitCover({ x: from.x - 10, y: from.y - 3, w: 20, h: 6, kind }));
  };

  // A long page is shown in its full width and scrolls. Everything else fits.
  const fit = space && size ? Math.min(space.w / size.w, space.h / size.h) : 0;
  const scale = space && size && isLong(size) ? Math.max(fit, Math.min(space.w, 720) / size.w) : fit;
  const height = screen?.covers[chosen]?.y;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a cover that is being dragged must not move the page under it
  useEffect(() => {
    const box = room.current;
    if (!box || height === undefined || !scale) return;
    const y = (height / 100) * box.scrollHeight;
    if (y < box.scrollTop || y > box.scrollTop + box.clientHeight - 40) box.scrollTop = y - box.clientHeight / 2;
  }, [chosen, tour.at, !scale]);
  return (
    <div ref={room} className="cover-stage" data-preview="">
      {screen && size && scale ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: a pad for the pointer; the panel adds covers from the keyboard
        <div className="cover-picture" data-picture="" style={{ width: size.w * scale, height: size.h * scale }} onPointerDown={begin} onPointerMove={pull} onPointerUp={end} onPointerCancel={end}>
          {/* biome-ignore lint/performance/noImgElement: the visitor's own picture, already on this device */}
          <img src={src} alt={t("The picture without covers")} draggable={false} />
          {screen.covers.map((cover, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: covers have no name of their own, and their order only changes when one is removed
            <CoverBox key={index} cover={cover} src={src} label={t("Cover {number}. Move it with the arrow keys, or hold Shift to change its size.", { number: index + 1 })} selected={index === chosen} onSelect={() => index !== chosen && tour.select(tour.at, { cover: index })} onChange={(next) => tour.editCover(index, next, "cover")} />
          ))}
          {draft ? <span className="cover-draft" style={{ left: `${draft.x}%`, top: `${draft.y}%`, width: `${draft.w}%`, height: `${draft.h}%` }} /> : null}
        </div>
      ) : null}
    </div>
  );
}
