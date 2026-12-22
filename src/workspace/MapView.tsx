"use client";
import { Check, TriangleAlert } from "lucide-react";
import { addSpot, setSpot, theEnd } from "@/engine/trail";
import { type Finding, goal, type Survey, type Track } from "@/engine/ways";
import { plural, t } from "@/i18n";
import { lineKey, nameOf, RouteMap } from "@/ui/RouteMap";
import type { Tour } from "./useTour";

/** What a finding means, and the change that puts it right. */
function useAdvice(tour: Tour) {
  const { trail } = tour;
  const { screens } = trail;
  return (finding: Finding): { text: string; fix: string; run: () => void } => {
    const { at } = finding;
    const name = nameOf(screens[at], at);
    if (finding.kind === "lost") {
      const from = Math.max(0, at - 1);
      return { text: t("Nobody gets to “{title}”.", { title: name }), fix: t("Lead there from “{title}”", { title: nameOf(screens[from], from) }), run: () => tour.connect(from, at) };
    }
    if (finding.kind === "self") {
      return {
        text: t("A marker on “{title}” leads to the stop it is on.", { title: name }),
        fix: t("Lead to the next stop"),
        run: () => {
          tour.select(at, { pin: finding.pin });
          tour.change((now) => setSpot(now, at, finding.pin, { target: "" }));
        },
      };
    }
    if (finding.kind === "circle") {
      return {
        text: t("From “{title}” no way leads to the end.", { title: name }),
        fix: t("Add a way out"),
        run: () => tour.change((now) => addSpot(now, at, { x: 50, y: 88, label: t("Finish"), target: theEnd })) && tour.select(at, { pin: screens[at].spots.length }),
      };
    }
    return { text: t("“{title}” has no marker. Visitors go on with the button below the picture.", { title: name }), fix: t("Add a marker"), run: () => tour.connect(at, at + 1) };
  };
}

/** The tour from above: every stop, every road, and whatever a visitor would stumble over. */
export function MapView({ tour, found, onOpen }: { tour: Tour; found: Survey; onOpen: () => void }) {
  const { trail, at, pin } = tour;
  const { screens } = trail;
  const advise = useAdvice(tour);
  const chosen = pin >= 0 ? goal(screens, at, screens[at].spots[pin].target) : -1;
  const lineLabel = (track: Track) => t("Road from {from} to {to}", { from: nameOf(screens[track.from], track.from), to: nameOf(screens[track.to], track.to) });
  const serious = found.findings.filter((finding) => finding.kind !== "bare");
  return (
    <div className="map-view">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a double click opens the stop, the button in the panel does the same */}
      <div className="map-room" onDoubleClick={(event) => (event.target as HTMLElement).closest(".map-stop") && onOpen()}>
        <RouteMap
          stops={screens}
          label={t("Map of the tour")}
          lost={found.reached.map((one) => !one)}
          ends={found.ends}
          selected={at}
          selectedLine={chosen >= 0 ? lineKey({ from: at, to: chosen }) : undefined}
          onStop={(stop) => tour.select(stop)}
          onLine={(track) => tour.select(track.from, { pin: track.pins[0] })}
          lineLabel={lineLabel}
          onConnect={tour.connect}
          note={(stop) => (found.reached[stop] ? found.ends[stop] ? <small>{t("The end")}</small> : null : <small data-bad="">{t("Nobody gets here")}</small>)}
        />
      </div>
      <div className="map-report">
        <p data-good={serious.length ? undefined : ""}>
          {serious.length ? <TriangleAlert size={22} aria-hidden="true" /> : <Check size={22} aria-hidden="true" />}
          <span>
            <strong>{found.routes ? (found.more ? t("More than {count} ways lead to an end.", { count: found.routes }) : plural(found.routes, "{count} way leads to an end.", "{count} ways lead to an end.")) : t("No way leads to an end.")}</strong>{" "}
            {found.routes ? plural(found.longest, "The longest passes {count} stop.", "The longest passes {count} stops.") : null}
          </span>
        </p>
        {found.findings.length ? (
          <ul>
            {found.findings.map((finding) => {
              const { text, fix, run } = advise(finding);
              return (
                <li key={`${finding.kind}${finding.at}${finding.kind === "self" ? finding.pin : ""}`} data-kind={finding.kind}>
                  <span>{text}</span>
                  <button type="button" className="button" onClick={run}>
                    {fix}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="map-how">{t("Pull the yellow handle of a stop onto another one to connect them. Click a line to choose its marker.")}</p>
        )}
      </div>
    </div>
  );
}
