"use client";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { knownSize, type Size, sizeOf } from "@/engine/pictures";
import { isLong } from "@/engine/stage";
import { type Cover, type CoverKind, clamp, coverAt, fitCover } from "@/engine/trail";
import { t } from "@/i18n";
import { CoverBox } from "@/ui/CoverBox";
import { moveOn } from "@/ui/scroll";
import { useLongPage } from "./useLongPage";
import type { Tour } from "./useTour";

/** The original picture with the covers on it. Dragging over a free place makes a new one. */
export function CoverStage({ tour, kind }: { tour: Tour; kind: CoverKind }) {
  const { screen, cover: chosen } = tour;
  const src = screen?.src ?? "";
  const room = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState<Size | null>(null);
  const [measured, setMeasured] = useState<{ src: string; size: Size } | null>(null);
  const [draft, setDraft] = useState<Cover | null>(null);
  const start = useRef<{ id: number; x: number; y: number; clientY: number; letsGo: boolean } | null>(null);

  useEffect(() => {
    if (!room.current) return;
    const watch = new ResizeObserver(([entry]) => setSpace({ w: entry.contentRect.width, h: entry.contentRect.height }));
    watch.observe(room.current);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    let active = true;
    if (src) void sizeOf(src).then((size) => active && setMeasured({ src, size }), () => undefined);
    return () => {
      active = false;
    };
  }, [src]);
  const size = measured?.src === src ? measured.size : knownSize(src);

  const placeOf = (event: PointerEvent) => {
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    return { x: clamp(((event.clientX - box.left) / box.width) * 100, 0, 100), y: clamp(((event.clientY - box.top) / box.height) * 100, 0, 100) };
  };
  const begin = (event: PointerEvent<HTMLElement>) => {
    if (event.button || start.current) return;
    event.preventDefault();
    start.current = { id: event.pointerId, clientY: event.clientY, letsGo: chosen >= 0, ...placeOf(event) };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (chosen >= 0) tour.select(tour.at);
  };
  const pull = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    if (from?.id !== event.pointerId) return;
    if (room.current) moveOn(room.current, event.clientY, from.clientY);
    const to = placeOf(event);
    setDraft({ x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), w: Math.abs(to.x - from.x), h: Math.abs(to.y - from.y), kind });
  };
  const end = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    start.current = null;
    setDraft(null);
    if (!size || from?.id !== event.pointerId || event.type === "pointercancel") return;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    const [wide, high] = draft ? [(draft.w / 100) * width, (draft.h / 100) * height] : [0, 0];
    const usual = coverAt(from.x, from.y, size, kind);
    // Pulled along a line as with a pen, a cover gets the height of the line. A click puts down
    // a small one, unless it was meant to let go of another.
    if (draft && Math.max(wide, high) > 8) tour.addCover(fitCover({ ...draft, ...(high > 6 ? {} : { y: usual.y, h: usual.h }), ...(wide > 6 ? {} : { x: usual.x, w: usual.w }) }));
    else if (!from.letsGo) tour.addCover(usual);
  };

  // A long page is shown in its full width and scrolls. Everything else fits.
  const fit = space && size ? Math.min(space.w / size.w, space.h / size.h) : 0;
  const long = !!space && !!size && isLong(size);
  const scale = long ? Math.max(fit, Math.min(space.w, 720) / size.w) : fit;
  const one = screen?.covers[chosen];
  const remember = useLongPage(room, tour, {
    ready: long,
    chosen: one && one.y + one.h / 2,
    first: screen?.covers[0]?.y ?? 0,
    isHeld: () => !!start.current || !!room.current?.querySelector("[data-held]"),
  });
  return (
    <div ref={room} className="cover-stage" data-preview="" onScroll={remember}>
      {screen && size && scale ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: a pad for the pointer; the panel adds covers from the keyboard
        <div className="cover-picture" data-picture="" data-long={long || undefined} style={{ width: size.w * scale, height: size.h * scale }} onPointerDown={begin} onPointerMove={pull} onPointerUp={end} onPointerCancel={end}>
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
