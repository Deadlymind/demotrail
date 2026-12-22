"use client";
import { Check, Info, Maximize2, TriangleAlert } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { type MapSizes, planMap } from "@/engine/map";
import { chart, type Fault, type Finding, goal, isFault, lead, type Survey, type Track } from "@/engine/ways";
import { plural, t } from "@/i18n";
import { lineKey, nameOf, RouteMap, roomy } from "@/ui/RouteMap";
import type { Tour } from "./useTour";

/** The scales of the map. The largest one that shows everything is taken. */
const scales: readonly MapSizes[] = [roomy, { column: 164, lane: 134, slim: 40, plateW: 108, plateH: 72, edge: 32, apart: 12, round: 16 }, { column: 140, lane: 112, slim: 34, plateW: 90, plateH: 58, edge: 28, apart: 12, round: 14 }, { column: 124, lane: 94, slim: 30, plateW: 78, plateH: 48, edge: 24, apart: 12, round: 12 }];
/** Only numbers, for tours that are too long for pictures. */
const stations: readonly MapSizes[] = [66, 56, 48, 42, 36, 32].map((column) => ({ column, lane: Math.max(35, column - 4), slim: 16, plateW: 30, plateH: 30, edge: 22, apart: 7, round: 9 }));
/** The button below the map needs this much of its room. */
const foot = 64;

/** The tour from above: every stop and every road. */
export function MapView({ tour, found, onOpen }: { tour: Tour; found: Survey; onOpen: () => void }) {
  const { trail, at, pin } = tour;
  const { screens } = trail;
  const room = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState<{ w: number; h: number } | null>(null);
  const [whole, setWhole] = useState(false);
  useLayoutEffect(() => {
    if (!room.current) return;
    const watch = new ResizeObserver(([{ target }]) => setSpace({ w: target.clientWidth, h: target.clientHeight }));
    watch.observe(room.current);
    return () => watch.disconnect();
  }, []);
  const { sizes, fits, small } = useMemo(() => {
    const drawn = chart(screens);
    const hasRoom = (size: MapSizes) => {
      const { width, height } = planMap(drawn, size, false);
      return !space || (width <= space.w && height <= space.h);
    };
    // In little, the map goes on in the next row where the first one ends.
    const rows = stations.map((size) => ({ size, perRow: Math.max(2, 1 + Math.floor(((space?.w ?? 900) - 2 * size.edge - size.plateW) / size.column)) }));
    const last = <T,>(list: readonly T[]) => list[list.length - 1];
    return { sizes: scales.find(hasRoom) ?? last(scales), fits: scales.some(hasRoom), small: rows.find(({ size, perRow }) => planMap(drawn, size, false, perRow).height <= (space?.h ?? 600) - foot) ?? last(rows) };
  }, [screens, space]);
  const isSmall = whole && !fits;
  const chosen = pin >= 0 ? goal(screens, at, screens[at].spots[pin].target) : -1;
  const lineLabel = (track: Track) => t("Road from {from} to {to}", { from: nameOf(screens[track.from], track.from), to: nameOf(screens[track.to], track.to) });
  return (
    <div className="map-view">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a double click opens the stop, the button in the panel does the same */}
      <div ref={room} className="map-room" style={{ paddingBottom: fits ? undefined : foot }} onDoubleClick={(event) => (event.target as HTMLElement).closest(".map-stop") && onOpen()}>
        <RouteMap
          stops={screens}
          sizes={isSmall ? small.size : sizes}
          perRow={isSmall ? small.perRow : undefined}
          onlyNumbers={isSmall}
          label={t("Map of the tour")}
          lost={found.reached.map((one) => !one)}
          ends={found.ends}
          selected={at}
          selectedLine={chosen >= 0 ? lineKey({ from: at, to: chosen }) : undefined}
          onStop={(stop) => tour.select(stop)}
          onLine={(track) => tour.select(track.from, { pin: track.pins[0] })}
          lineLabel={lineLabel}
          onConnect={isSmall ? undefined : tour.connect}
          note={(stop) => (found.reached[stop] ? found.ends[stop] ? <small>{t("The end")}</small> : null : <small data-bad="">{t("Nobody gets here")}</small>)}
        />
      </div>
      {fits ? null : (
        <button type="button" className="button map-fit" aria-pressed={whole} onClick={() => setWhole(!whole)}>
          <Maximize2 size={18} aria-hidden="true" />
          {t("Fit all")}
        </button>
      )}
    </div>
  );
}

/** What a fault means, and what the click that puts it right is called. */
function advice({ screens }: Tour["trail"], fault: Fault): { text: string; fix: string } {
  const name = (at: number) => nameOf(screens[at], at);
  const title = name(fault.at);
  if (fault.kind === "lost") {
    return {
      text: fault.more ? plural(fault.more, "Nobody gets to “{title}” and {count} stop behind it.", "Nobody gets to “{title}” and {count} stops behind it.", { title }) : t("Nobody gets to “{title}”.", { title }),
      fix: t("Lead there from “{title}”", { title: name(fault.from) }),
    };
  }
  if (fault.kind === "circle") return { text: t("From “{title}” no way leads to the end.", { title }), fix: t("Add a way out") };
  const to = lead(screens, fault.at);
  return { text: t("A marker on “{title}” leads to the stop it is on.", { title }), fix: to < 0 ? t("Lead to the end of the tour") : t("Lead to “{title}”", { title: name(to) }) };
}

const keyOf = (finding: Finding) => `${finding.kind}${finding.at}${finding.kind === "self" ? finding.pin : ""}`;

/** How many ways there are, and whatever a visitor would stumble over. */
export function MapReport({ tour, found, onOpen }: { tour: Tour; found: Survey; onOpen: () => void }) {
  const { screens } = tour.trail;
  const box = useRef<HTMLDivElement>(null);
  const faults = found.findings.filter(isFault);
  const bare = found.findings.find((finding) => finding.kind === "bare");
  const { routes, longest } = found;
  const mend = (fault: Fault) => {
    tour.repair(fault);
    // The button is gone with its fault: the next one is at hand, or the good news.
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("li button, p")?.focus());
  };
  return (
    <div ref={box} className="map-report">
      <p role="status" tabIndex={-1} data-good={faults.length ? undefined : ""}>
        {faults.length ? <TriangleAlert size={22} aria-hidden="true" /> : <Check size={22} aria-hidden="true" />}
        <span>
          <strong>{!routes ? t("No way leads to an end.") : routes === 1 ? plural(longest, "The tour ends after {count} stop.", "The tour ends after {count} stops.") : found.more ? t("More than {count} ways lead to an end.", { count: routes }) : t("{count} ways lead to an end.", { count: routes })}</strong>{" "}
          {routes > 1 ? plural(longest, "The longest passes {count} stop.", "The longest passes {count} stops.") : null}
        </span>
      </p>
      {faults.length || bare ? (
        <ul>
          {faults.map((fault) => {
            const { text, fix } = advice(tour.trail, fault);
            return (
              <li key={keyOf(fault)} data-kind={fault.kind}>
                <span>{text}</span>
                <button type="button" className="button" onClick={() => mend(fault)}>
                  {fix}
                </button>
              </li>
            );
          })}
          {bare?.kind === "bare" ? (
            <li data-kind="bare">
              <Info size={20} aria-hidden="true" />
              <span>{bare.count > 1 ? plural(bare.count, "{count} stop has no marker. Visitors go on with the button below the picture.", "{count} stops have no marker. Visitors go on with the button below the picture.") : t("“{title}” has no marker. Visitors go on with the button below the picture.", { title: nameOf(screens[bare.at], bare.at) })}</span>
              <button
                type="button"
                className="button bare"
                onClick={() => {
                  tour.select(bare.at);
                  onOpen();
                }}
              >
                {bare.count > 1 ? t("Open the first of them") : t("Open it")}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
