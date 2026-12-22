"use client";
import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type MapSizes, planMap } from "@/engine/map";
import { chart, type Track } from "@/engine/ways";
import { rtl, t } from "@/i18n";
import { useLocale } from "@/use-locale";
import "./map.css";

export type MapStop = { id: string; title: string; src: string; spots: readonly { target: string }[] };

export const roomy: MapSizes = { column: 192, lane: 156, slim: 46, plateW: 128, plateH: 86, edge: 38, apart: 13, round: 18 };

export const nameOf = (stop: { title: string } | undefined, at: number): string => stop?.title.trim() || t("Stop {number}", { number: at + 1 });

type Props = {
  stops: readonly MapStop[];
  label: string;
  sizes?: MapSizes;
  /** Stops nobody gets to, and stops where the tour ends. */
  lost?: readonly boolean[];
  ends?: readonly boolean[];
  /** Lines that are closed right now, as "from>to". */
  closed?: ReadonlySet<string>;
  onLine?: (track: Track) => void;
  lineLabel?: (track: Track) => string;
  selected?: number;
  selectedLine?: string;
  onStop?: (at: number) => void;
  /** Draws a new line from one stop to another. */
  onConnect?: (from: number, to: number) => void;
  note?: (at: number) => ReactNode;
  /** Discs with a number instead of pictures with a name. */
  onlyNumbers?: boolean;
  /** How many columns stand side by side before the map goes on in the next row. */
  perRow?: number;
  className?: string;
};

export const lineKey = (track: Pick<Track, "from" | "to">): string => `${track.from}>${track.to}`;

/** What is seen of a stop: its picture with its name, or only its number. */
function Face({ stop, at, high, onlyNumber, children }: { stop: MapStop; at: number; high: number; onlyNumber: boolean; children: ReactNode }) {
  const name = nameOf(stop, at);
  if (onlyNumber) {
    return (
      <span className="map-plate" style={{ height: high }}>
        <b aria-hidden="true">{at + 1}</b>
        <span className="unseen">
          {`${at + 1}. ${name}`} {children}
        </span>
      </span>
    );
  }
  return (
    <>
      <span className="map-plate" style={{ height: high }}>
        {/* biome-ignore lint/performance/noImgElement: the visitor's own picture, already on this device */}
        <img src={stop.src} alt="" draggable={false} loading="lazy" />
        <b>{at + 1}</b>
      </span>
      <span className="map-name" data-user-content="" dir="auto">
        {name}
      </span>
      {children}
    </>
  );
}

/** Closed lines lie at the bottom, so that they leave no trace on one that is open. */
const layers = { closed: 0, lost: 0, back: 1, open: 1, chosen: 2 };

/** The whole tour as a map: every stop a plate, every marker a line. */
export function RouteMap({ stops, label, sizes = roomy, lost, ends, closed, onLine, lineLabel, selected, selectedLine, onStop, onConnect, note, onlyNumbers = false, perRow, className = "" }: Props) {
  const lang = useLocale();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the language decides on which side the map begins
  const plan = useMemo(() => planMap(chart(stops), sizes, rtl(), perRow), [stops, sizes, perRow, lang]);
  const field = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState<{ from: number; x: number; y: number; over: number } | null>(null);
  const { plateW, plateH } = sizes;

  // The chosen stop is brought into view, also when it was chosen somewhere else.
  useEffect(() => {
    const box = field.current?.parentElement;
    const stop = plan.stops.find((one) => one.at === selected);
    if (!box || !stop) return;
    if (stop.x - plateW / 2 < box.scrollLeft + 20 || stop.x + plateW / 2 > box.scrollLeft + box.clientWidth - 20) box.scrollTo({ left: stop.x - box.clientWidth / 2, behavior: "smooth" });
    if (stop.y - plateH / 2 < box.scrollTop + 10 || stop.y + plateH > box.scrollTop + box.clientHeight - 10) box.scrollTo({ top: stop.y - box.clientHeight / 2, behavior: "smooth" });
  }, [selected, plan, plateW, plateH]);

  const stateOf = (track: Track): keyof typeof layers => (closed?.has(lineKey(track)) ? "closed" : lost?.[track.from] ? "lost" : selectedLine === lineKey(track) ? "chosen" : track.back ? "back" : "open");
  const lines = plan.lines.map((line) => ({ ...line, state: stateOf(line.track) })).sort((one, other) => layers[one.state] - layers[other.state]);

  const faceOf = (at: number) => (
    <Face stop={stops[at]} at={at} high={plateH} onlyNumber={onlyNumbers}>
      {note?.(at)}
    </Face>
  );

  const place = (event: { clientX: number; clientY: number }) => {
    const box = field.current?.getBoundingClientRect();
    return box ? { x: event.clientX - box.left, y: event.clientY - box.top } : { x: 0, y: 0 };
  };
  const stopAt = (x: number, y: number, except: number) => plan.stops.find((stop) => stop.at !== except && Math.abs(stop.x - x) < plateW / 2 + 12 && Math.abs(stop.y - y) < plateH / 2 + 22)?.at ?? -1;

  /** Arrow keys go to the nearest stop in that direction, to the side also into the next row. */
  const walk = (event: KeyboardEvent, at: number) => {
    const way = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    const here = plan.stops.find((stop) => stop.at === at);
    if (!way || !here) return;
    event.preventDefault();
    const [next] = plan.stops
      .map((stop) => (way[0] ? { stop, along: (stop.column - here.column) * way[0] * (rtl() ? -1 : 1), aside: Math.abs(stop.lane - here.lane) } : { stop, along: (stop.y - here.y) * way[1], aside: Math.abs(stop.x - here.x) }))
      .filter(({ along }) => along > 0)
      .sort((a, b) => a.along + a.aside * 2 - (b.along + b.aside * 2));
    if (!next) return;
    onStop?.(next.stop.at);
    field.current?.querySelector<HTMLElement>(`[data-stop="${next.stop.at}"]`)?.focus();
  };

  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a map without buttons still has to scroll from the keyboard
    <section className={`map ${className}`} aria-label={label} tabIndex={onStop || onLine ? undefined : 0} data-numbers={onlyNumbers || undefined}>
      <div ref={field} className="map-field" style={{ width: plan.width, height: plan.height } as CSSProperties}>
        <svg className="map-lines" width={plan.width} height={plan.height} aria-hidden="true">
          {lines.map(({ track, path, arrow, state }) => {
            const key = lineKey(track);
            const [long, half] = onlyNumbers ? [8, 6] : [13, 9];
            const tail = arrow.x + (rtl() ? long : -long);
            return (
              <g key={key} data-state={state}>
                {onLine ? <path className="map-reach" d={path} onClick={() => onLine(track)} /> : null}
                <path className="map-line" d={path} />
                <path className="map-arrow" d={`M${tail} ${arrow.y - half}L${arrow.x} ${arrow.y}L${tail} ${arrow.y + half}Z`} />
              </g>
            );
          })}
          {pull ? <path className="map-pull" d={`M${plan.stops[pull.from].x} ${plan.stops[pull.from].y}L${pull.x} ${pull.y}`} /> : null}
        </svg>
        {onLine && !onlyNumbers
          ? plan.lines.map(({ track, middle }) => {
              const key = lineKey(track);
              const isClosed = closed?.has(key);
              return (
                <button key={key} type="button" className="map-knob" data-closed={isClosed || undefined} aria-pressed={closed ? isClosed : undefined} aria-label={lineLabel?.(track)} title={lineLabel?.(track)} style={{ left: middle.x, top: middle.y }} onClick={() => onLine(track)}>
                  <i />
                </button>
              );
            })
          : null}
        {plan.stops.map(({ at, x, y }) => {
          const stop = stops[at];
          const common = {
            className: "map-stop",
            style: { left: x - plateW / 2, top: y - plateH / 2, width: plateW },
            title: onlyNumbers ? nameOf(stop, at) : undefined,
            "data-stop": at,
            "data-lost": lost?.[at] || undefined,
            "data-end": ends?.[at] || undefined,
            "data-over": pull?.over === at || undefined,
          };
          return onStop ? (
            <button key={stop.id} type="button" {...common} aria-pressed={selected === at} onClick={() => onStop(at)} onKeyDown={(event) => walk(event, at)}>
              {faceOf(at)}
            </button>
          ) : (
            <div key={stop.id} {...common}>
              {faceOf(at)}
            </div>
          );
        })}
        {onConnect && selected !== undefined && plan.stops[selected] ? (
          <span
            className="map-handle"
            title={t("Drag to another stop to connect the two")}
            style={{ left: plan.stops[selected].x + ((rtl() ? -1 : 1) * plateW) / 2, top: plan.stops[selected].y + plateH / 2 - 9 }}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setPull({ from: selected, ...place(event), over: -1 });
            }}
            onPointerMove={(event) => {
              if (!pull) return;
              const { x, y } = place(event);
              setPull({ ...pull, x, y, over: stopAt(x, y, pull.from) });
            }}
            onPointerUp={() => {
              if (pull && pull.over >= 0) onConnect(pull.from, pull.over);
              setPull(null);
            }}
            onPointerCancel={() => setPull(null)}
          />
        ) : null}
      </div>
    </section>
  );
}
