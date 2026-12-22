"use client";
import { useMemo, useState } from "react";
import { goal, survey, type Track } from "@/engine/ways";
import { locale, plural, t } from "@/i18n";
import { clinicTrail } from "@/samples/clinic";
import { lineKey, nameOf, RouteMap } from "@/ui/RouteMap";
import { useLocale } from "@/use-locale";

export function Fork() {
  const lang = useLocale();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words in the tour change with the language
  const stops = useMemo(() => clinicTrail().screens, [lang]);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const found = useMemo(
    () =>
      survey(
        stops.map((stop, from) => ({ id: stop.id, spots: stop.spots.filter((spot) => !closed.has(lineKey({ from, to: goal(stops, from, spot.target) }))) })),
        true,
      ),
    [stops, closed],
  );
  const names = (list: readonly number[]) => new Intl.ListFormat(locale(), { type: "conjunction" }).format(list.map((at) => nameOf(stops[at], at)));
  const lost = found.findings.flatMap((one) => (one.kind === "lost" ? [one.at] : []));
  const stuck = found.findings.flatMap((one) => (one.kind === "stuck" ? [one.at] : []));
  const toggle = (track: Track) => {
    const next = new Set(closed);
    if (!next.delete(lineKey(track))) next.add(lineKey(track));
    setClosed(next);
  };
  const lineLabel = (track: Track) => {
    const values = { from: nameOf(stops[track.from], track.from), to: nameOf(stops[track.to], track.to) };
    return closed.has(lineKey(track)) ? t("Open the road from {from} to {to}", values) : t("Close the road from {from} to {to}", values);
  };

  return (
    <section className="fork" aria-labelledby="fork-title">
      <header>
        <h2 id="fork-title">{t("Let people choose their own way")}</h2>
        <p>{t("Put several markers on one screenshot and the tour forks. The map shows every way through it, here for a clinic where plants are the patients. Click a line to close that road and see who gets lost.")}</p>
      </header>
      <RouteMap stops={stops} label={t("Map of the sample tour")} lost={found.reached.map((one) => !one)} closed={closed} onLine={toggle} lineLabel={lineLabel} className="fork-map" />
      <div className="fork-news" aria-live="polite">
        <p>
          <strong>{found.routes ? plural(found.routes, "{count} way leads from the start to the end.", "{count} ways lead from the start to the end.") : t("Nobody gets to the end any more.")}</strong>{" "}
          {stuck.length ? t("This is where the road ends now: {stops}.", { stops: names(stuck) }) : null} {lost.length ? t("Nobody gets to see: {stops}.", { stops: names(lost) }) : null}
          {closed.size ? null : t("The dotted line leads back to the start.")}
        </p>
        <button type="button" className="button" disabled={!closed.size} onClick={() => setClosed(new Set())}>
          {t("Open all roads")}
        </button>
      </div>
    </section>
  );
}
