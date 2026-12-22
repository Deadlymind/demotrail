"use client";
import { Download, FolderOpen, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { plural, t } from "@/i18n";
import { clinicTrail } from "@/samples/clinic";
import { thirstyTrail } from "@/samples/thirsty";
import { chooseFiles } from "@/ui/choose";
import { Dialog } from "@/ui/Dialog";
import { dirOf } from "@/ui/direction";
import { when } from "@/ui/when";
import { useLocale } from "@/use-locale";
import { saveProject } from "./ExportDialog";
import { type Kept, shelf } from "./store";
import type { SampleName, Tour } from "./useTour";

/** Before a tour that is not kept makes room for another one. */
export function LeaveDialog({ tour, answer }: { tour: Tour; answer: (goes: boolean) => void }) {
  return (
    <Dialog title={t("This tour is not saved")} className="small" onClose={() => answer(false)}>
      <p>{t("When another tour takes its place, “{title}” is gone. Save the project as a file if you still need it.", { title: tour.trail.title || t("My tour") })}</p>
      <div className="row">
        <button type="button" className="button main" onClick={() => saveProject(tour)}>
          <Download size={20} aria-hidden="true" />
          {t("Save project")}
        </button>
        <button type="button" className="button" onClick={() => answer(true)}>
          {t("Go on without it")}
        </button>
      </div>
    </Dialog>
  );
}

/** All tours on this device, the samples, and the way in for a project file. */
export function ToursDialog({ tour, onClose }: { tour: Tour; onClose: () => void }) {
  const lang = useLocale();
  const [all, setAll] = useState<Kept[]>([]);
  const list = all.filter((one) => one.id !== tour.id);
  const [asking, setAsking] = useState("");
  useEffect(() => {
    void shelf().then(setAll);
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the samples speak the language of the page
  const samples = useMemo(
    () =>
      (
        [
          ["signs", thirstyTrail()],
          ["clinic", clinicTrail()],
        ] as const
      ).map(([name, trail]) => ({ name: name as SampleName, title: trail.title, picture: trail.screens[0].src, stops: trail.screens.length })),
    [lang],
  );
  const leave = (work: Promise<void>) => {
    onClose();
    void work;
  };
  const stops = (count: number) => plural(count, "{count} stop", "{count} stops");
  return (
    <Dialog title={t("Tours")} className="tours" onClose={onClose}>
      <div className="row">
        <button type="button" className="button main" onClick={() => leave(tour.start("blank"))}>
          <Plus size={20} aria-hidden="true" />
          {t("New tour")}
        </button>
        <button type="button" className="button" onClick={() => chooseFiles(".json,.demotrail", ([file]) => leave(tour.openProject(file)))}>
          <FolderOpen size={20} aria-hidden="true" />
          {t("Open a project file")}
        </button>
      </div>
      <h3>{t("On this device")}</h3>
      {list.length ? (
        <ul className="shelf">
          {list.map(({ id, title, stops: count, at, picture }) => (
            <li key={id}>
              <button type="button" className="shelf-open" onClick={() => leave(tour.openKept(id))}>
                {/* biome-ignore lint/performance/noImgElement: a small picture kept on this device */}
                {picture ? <img src={picture} alt="" /> : <i aria-hidden="true" />}
                <span>
                  <b data-user-content="" dir={dirOf(title || t("My tour"))}>
                    {title || t("My tour")}
                  </b>
                  <small>{stops(count)}</small>
                  <small>{when(at, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</small>
                </span>
              </button>
              <button
                type="button"
                className="button bare"
                onBlur={() => setAsking("")}
                onClick={async () => {
                  if (asking !== id) {
                    setAsking(id);
                    return;
                  }
                  await tour.throwAway(id);
                  setAll(await shelf());
                }}
              >
                <Trash2 size={18} aria-hidden="true" />
                {asking === id ? t("Delete it for good") : t("Delete")}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{tour.keeping ? t("When you start or open another tour, the one you are working on moves here.") : t("No tour is kept, because you switched that off beside the title.")}</p>
      )}
      <h3>{t("Samples to take apart")}</h3>
      <ul className="shelf">
        {samples.map(({ name, title, picture, stops: count }) => (
          <li key={name}>
            <button type="button" className="shelf-open" onClick={() => leave(tour.start(name))}>
              {/* biome-ignore lint/performance/noImgElement: drawn in code, there is nothing to optimise */}
              <img src={picture} alt="" />
              <span>
                <b>{title}</b>
                <small>{stops(count)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
