"use client";
import { type KeyboardEvent, type PointerEvent, useEffect, useRef } from "react";
import { coverInk, loadImage, paintCover } from "@/engine/pictures";
import { isLong } from "@/engine/stage";
import { type Cover, fitCover } from "@/engine/trail";
import { moveOn } from "./scroll";
import "./cover.css";

type Props = {
  cover: Cover;
  src: string;
  label: string;
  selected?: boolean;
  onSelect?: () => void;
  onChange: (cover: Cover) => void;
};

/** What the cover will look like in the file, made with the same brush. */
function CoverPaint({ cover, src }: { cover: Cover; src: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (cover.kind === "solid") return;
    let active = true;
    const paint = async () => {
      const image = await loadImage(src);
      const board = canvas.current;
      if (!active || !board) return;
      const [w, h] = [image.naturalWidth, image.naturalHeight];
      const [x, y] = [Math.floor((cover.x / 100) * w), Math.floor((cover.y / 100) * h)];
      board.width = Math.max(1, Math.min(w, Math.ceil(((cover.x + cover.w) / 100) * w)) - x);
      board.height = Math.max(1, Math.min(h, Math.ceil(((cover.y + cover.h) / 100) * h)) - y);
      const pen = board.getContext("2d");
      if (!pen) return;
      pen.drawImage(image, -x, -y);
      paintCover(pen, { x: 0, y: 0, w: 100, h: 100, kind: cover.kind }, board.width, board.height);
    };
    const frame = requestAnimationFrame(() => void paint().catch(() => undefined));
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [cover, src]);
  return cover.kind === "solid" ? <span className="cover-paint" style={{ background: coverInk }} /> : <canvas ref={canvas} className="cover-paint" />;
}

const corners = ["nw", "ne", "sw", "se"] as const;
type Grip = { x: number; y: number; w: number; h: number; cover: Cover; corner: string; stage: HTMLElement | null; scrolled: number };

/** A cover on a picture: drag it, pull its corners, or use the arrow keys. Lives in a box of the picture's size. */
export function CoverBox({ cover, src, label, selected = false, onSelect, onChange }: Props) {
  const start = useRef<Grip | null>(null);

  const grab = (event: PointerEvent<HTMLElement>, corner = "") => {
    if (event.button) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect?.();
    const own = event.currentTarget.closest(".cover") as HTMLElement;
    const stage = own.closest<HTMLElement>("[data-preview]");
    const box = (own.closest("[data-picture]") as HTMLElement).getBoundingClientRect();
    start.current = { x: event.clientX, y: event.clientY, w: box.width, h: box.height, cover, corner, stage, scrolled: stage?.scrollTop ?? 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    own.toggleAttribute("data-held", true);
    own.focus({ preventScroll: true });
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const from = start.current;
    if (!from) return;
    event.stopPropagation();
    if (from.stage) moveOn(from.stage, event.clientY, from.y);
    const down = event.clientY - from.y + (from.stage?.scrollTop ?? 0) - from.scrolled;
    const [dx, dy] = [((event.clientX - from.x) / from.w) * 100, (down / from.h) * 100];
    const { x, y, w, h } = from.cover;
    if (!from.corner) return onChange(fitCover({ ...cover, x: x + dx, y: y + dy, w, h }));
    // The opposite corner stays where it is, also when the pull goes past it.
    const [ax, bx] = from.corner.includes("w") ? [Math.max(0, x + dx), x + w] : [x, Math.min(100, x + w + dx)];
    const [ay, by] = from.corner.includes("n") ? [Math.max(0, y + dy), y + h] : [y, Math.min(100, y + h + dy)];
    onChange(fitCover({ ...cover, x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) }));
  };
  const drop = (event: PointerEvent<HTMLElement>) => {
    start.current = null;
    event.currentTarget.closest(".cover")?.removeAttribute("data-held");
  };
  const press = (event: KeyboardEvent<HTMLElement>) => {
    const step = event.altKey ? 0.2 : 1;
    // One percent of a long page would be a leap, so there it is one percent of the width.
    const { width, height } = (event.currentTarget.closest("[data-picture]") as HTMLElement).getBoundingClientRect();
    const down = isLong({ w: width, h: height }) ? (step * width) / height : step;
    const way = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowDown: [0, down], ArrowUp: [0, -down] }[event.key];
    if (!way || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    // Shift pulls the corner instead of moving the cover.
    onChange(fitCover(event.shiftKey ? { ...cover, w: cover.w + way[0], h: cover.h + way[1] } : { ...cover, x: cover.x + way[0], y: cover.y + way[1] }));
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a button may not hold the corner handles
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={selected}
      className="cover"
      data-selected={selected || undefined}
      style={{ left: `${cover.x}%`, top: `${cover.y}%`, width: `${cover.w}%`, height: `${cover.h}%` }}
      onFocus={onSelect}
      onPointerDown={(event) => grab(event)}
      onPointerMove={move}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={press}
    >
      <CoverPaint cover={cover} src={src} />
      {selected ? corners.map((corner) => <span key={corner} className="cover-corner" data-corner={corner} onPointerDown={(event) => grab(event, corner)} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} />) : null}
    </div>
  );
}
