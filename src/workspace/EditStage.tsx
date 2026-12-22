"use client";
import { type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { toShow } from "@/engine/pictures";
import type { Player, Show } from "@/engine/player";
import { playerCss } from "@/engine/player-css";
import { player } from "@/engine/run";
import { isLong } from "@/engine/stage";
import { onPicture } from "@/engine/trail";
import { goal } from "@/engine/ways";
import { rtl, t } from "@/i18n";
import { toast } from "@/kit";
import { nameOf } from "@/ui/RouteMap";
import { explain } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { playerWords } from "@/words";
import type { Tour } from "./useTour";

type Grip = { pin: number; id: number; x: number; y: number; scrolled: number; from: { x: number; y: number }; per: { x: number; y: number }; moved: boolean };

/**
 * The stop as visitors see it, with markers that can be moved. It is the real
 * player: only the camera stays back while places are chosen, and it comes
 * closer when `near` is set, to judge the look.
 */
export function EditStage({ tour, near, onWords }: { tour: Tour; near: boolean; onWords: (field: "title" | "note" | "label") => void }) {
  const { trail, at, pin, screen } = tour;
  const lang = useLocale();
  const room = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<{ player: Player; lang: string; near: boolean } | null>(null);
  const grip = useRef<Grip | null>(null);
  const wantsFocus = useRef(false);
  const added = useRef(0);
  const [show, setShow] = useState<Show | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    toShow(trail, lang, rtl())
      .then((made) => active && setShow(made))
      .catch((problem) => active && toast.error(explain(problem), { id: "stage" }));
    return () => {
      active = false;
    };
  }, [trail, lang]);
  const dressed = useMemo(() => (show && !near ? { ...show, zoom: 1, dim: 0, pointer: false, stops: show.stops.map(({ zoom: _, ...stop }) => stop) } : show), [show, near]);

  useEffect(() => {
    if (!dressed?.stops[at] || !root.current) return;
    if (run.current?.lang === dressed.lang && run.current.near === near) run.current.player.update(dressed, at);
    else {
      run.current?.player.destroy();
      run.current = { lang: dressed.lang, near, player: player(root.current, dressed, playerWords(), { controls: false, line: false, whole: !near, still: !near, start: at }) };
      setReady(true);
    }
    const stop = dressed.stops[at];
    root.current.querySelectorAll<HTMLElement>(".dt-mark").forEach((mark, index) => {
      const to = goal(dressed.stops, at, stop.spots[index]?.target ?? "");
      const where = to === -2 ? stop.spots[index].target : to === -1 ? t("the end") : nameOf(dressed.stops[to], to);
      mark.toggleAttribute("data-chosen", index === pin);
      mark.setAttribute("role", "button");
      mark.setAttribute("aria-pressed", String(index === pin));
      mark.setAttribute("aria-label", t("Marker {number}, leads to {place}. Move it with the arrow keys.", { number: index + 1, place: where }));
      if (index === pin && wantsFocus.current) mark.focus({ preventScroll: true });
    });
    if (pin >= 0) wantsFocus.current = false;
  }, [dressed, at, pin, near]);
  useEffect(
    () => () => {
      run.current?.player.destroy();
      run.current = null;
    },
    [],
  );

  const markOf = (target: EventTarget) => {
    const mark = (target as HTMLElement).closest(".dt-mark");
    return mark?.parentElement ? [...mark.parentElement.children].indexOf(mark) : -1;
  };
  const grab = (event: PointerEvent<HTMLDivElement>) => {
    const stage = run.current?.player;
    if (event.button || !stage || !screen || grip.current || (event.target as HTMLElement).closest(".dt-sign, .dt-reach")) return;
    const index = markOf(event.target);
    const [x, y] = [event.clientX, event.clientY];
    const place = stage.locate(x, y, index >= 0);
    const [here, there] = [stage.locate(x, y, true), stage.locate(x + 100, y + 100, true)];
    if (!place || !here || !there) return;
    // The camera may follow the marker, so the scale is taken once and kept.
    grip.current = { pin: index, id: event.pointerId, x, y, scrolled: event.currentTarget.scrollTop, from: index >= 0 ? screen.spots[index] : place, per: { x: (there.x - here.x) / 100, y: (there.y - here.y) / 100 }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (index >= 0) {
      wantsFocus.current = true;
      tour.select(at, { pin: index });
    }
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const held = grip.current;
    if (!held || held.id !== event.pointerId) return;
    const box = event.currentTarget;
    if (held.moved && held.pin >= 0) {
      // Near the edge a long page moves on under the marker.
      const { top, bottom } = box.getBoundingClientRect();
      box.scrollTop += event.clientY > bottom - 30 ? 16 : event.clientY < top + 30 ? -16 : 0;
    }
    const [dx, dy] = [event.clientX - held.x, event.clientY - held.y + box.scrollTop - held.scrolled];
    if (!held.moved && Math.hypot(dx, dy) < 5) return;
    held.moved = true;
    if (held.pin >= 0) tour.editSpot(held.pin, onPicture(held.from.x + dx * held.per.x, held.from.y + dy * held.per.y), "drag");
  };
  const drop = (event: PointerEvent) => {
    const held = grip.current;
    grip.current = null;
    if (!held || held.id !== event.pointerId || event.type === "pointercancel") return;
    if (held.pin >= 0 || held.moved) return;
    wantsFocus.current = true;
    added.current = performance.now();
    tour.addSpot(held.from);
  };
  const click = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (target.closest(".dt-reach")) return;
    // Nothing on this stage leads away. A click is for changing it.
    event.preventDefault();
    event.stopPropagation();
    const row = target.closest(".dt-direction");
    const index = row?.parentElement ? [...row.parentElement.children].indexOf(row) : markOf(target);
    if (row || index >= 0) {
      tour.select(at, { pin: index });
      // A single marker without words of its own has no row, so rows and markers have the same order.
      if (row || event.detail === 0) onWords("label");
    } else if (target.closest(".dt-note")) onWords("note");
    else if (target.closest(".dt-sign")) onWords("title");
  };
  const follow = (event: MouseEvent) => {
    const spot = screen?.spots[pin];
    // A quick double click on a free place puts up one marker and stays here.
    if (!spot || performance.now() - added.current < 700 || (event.target as HTMLElement).closest(".dt-sign, .dt-reach")) return;
    const to = goal(trail.screens, at, spot.target);
    if (to >= 0 && to !== at) tour.select(to);
  };
  const press = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 5 : 1;
    const way = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowDown: [0, step], ArrowUp: [0, -step] }[event.key];
    const index = markOf(event.target);
    const spot = screen?.spots[index];
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (way && spot) tour.editSpot(index, onPicture(spot.x + way[0], spot.y + way[1]), "nudge");
    else if (spot && (event.key === "Delete" || event.key === "Backspace")) tour.removeSpot(index);
    else if (!way && event.key !== "Home") return;
    event.preventDefault();
    event.stopPropagation();
  };

  const stop = show?.stops[at];
  // A page captured from top to bottom keeps its width here and scrolls to the marker that is chosen.
  const long = !!stop && !near && isLong(stop);
  const height = screen?.spots[Math.max(pin, 0)]?.y ?? 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: another stop or marker can be at the same height
  useEffect(() => {
    const box = room.current;
    if (!box || !long || grip.current) return;
    const y = (height / 100) * box.scrollHeight;
    if (y < box.scrollTop + 24 || y > box.scrollTop + box.clientHeight - 24) box.scrollTop = y - box.clientHeight / 2;
  }, [long, at, pin, height]);
  const style = { "--ratio": stop ? stop.h / stop.w : 0.6, "--dt-font": trail.letters ? "var(--type)" : undefined } as CSSProperties;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a pad for the pointer; from the keyboard, the markers in it and the panel do the same
    <div ref={room} className="edit-stage" style={style} data-preview="" data-ready={ready || undefined} data-near={near || undefined} data-long={long || undefined} onPointerDownCapture={grab} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onClickCapture={click} onDoubleClick={follow} onKeyDownCapture={press}>
      <style href="dt-player" precedence="default">
        {playerCss}
      </style>
      <div ref={root} className="edit-player" />
    </div>
  );
}
