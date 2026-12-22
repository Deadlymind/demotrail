"use client";
import { Check, CircleDashed, Download, Eye, FolderOpen, ImagePlus, Map as MapIcon, MapPin, Play, Redo2, SquareDashed, TriangleAlert, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type CoverKind, limits } from "@/engine/trail";
import { isFault, survey } from "@/engine/ways";
import { plural, t } from "@/i18n";
import { accepts, type Command, fileName, isWriting, printed, save, toast, useCommands, useIntake } from "@/kit";
import { chooseFiles, pictureTypes } from "@/ui/choose";
import { dirOf } from "@/ui/direction";
import { Toggle } from "@/ui/fields";
import { Popover } from "@/ui/Popover";
import { explain, wrongKind } from "@/ui/problems";
import { useNarrow } from "@/ui/useNarrow";
import { when } from "@/ui/when";
import { useLocale } from "@/use-locale";
import { CoverStage } from "./CoverStage";
import { EditStage } from "./EditStage";
import { ExportDialog, type Format, saveProject } from "./ExportDialog";
import { LookPanel } from "./LookPanel";
import { MapReport, MapView } from "./MapView";
import { finished, pageFile, tourName } from "./out";
import { PlayDialog } from "./PlayDialog";
import { SignPlate } from "./SignPlate";
import { StopPanel } from "./StopPanel";
import { Strip } from "./Strip";
import { cards } from "./store";
import { LeaveDialog, ToursDialog } from "./ToursDialog";
import { type Mode, type Tour, useTour } from "./useTour";
import "./workspace.css";

type Open = "play" | "tours" | Format | null;
const fileTypes = `${pictureTypes},.json,.demotrail`;

const marks = { sample: Eye, lost: TriangleAlert, saving: CircleDashed, saved: Check };

/** Says whether the work is safe, and lets people decide that it should not be kept. */
function Safe({ tour }: { tour: Tour }) {
  const { draft, keeping, untouched } = tour;
  /** How many tours would be deleted, while the question is asked. */
  const [asking, setAsking] = useState(0);
  const state = untouched ? "sample" : !keeping || draft.refused ? "lost" : draft.pending || !draft.savedAt ? "saving" : "saved";
  const words = { sample: t("Sample"), lost: t("Not saved"), saving: t("Saving"), saved: t("Saved") };
  const Mark = marks[state];
  const news = untouched
    ? keeping
      ? t("This is a sample. As soon as you change it, it is saved on this device.")
      : t("This is a sample. What you change is not kept, because you switched that off.")
    : !keeping
      ? t("Nothing is kept. When you close this tab, the tour is gone.")
      : draft.savedAt
        ? t("Every change is saved on this device, at {time} the last time. Nothing is uploaded.", { time: when(draft.savedAt, { timeStyle: "short" }) })
        : t("Every change is saved on this device. Nothing is uploaded.");
  const turn = (on: boolean) => {
    const count = on ? 0 : cards().length;
    setAsking(count);
    if (!count) void tour.keepTours(on);
  };
  return (
    <>
      <Popover
        className="button bare safe"
        onClose={() => setAsking(0)}
        button={
          <>
            <Mark size={18} aria-hidden="true" />
            <span>{words[state]}</span>
          </>
        }
      >
        <div data-state={state}>
          {draft.refused ? (
            <p>{t("This browser does not let the page keep anything. Save the project as a file before you leave.")}</p>
          ) : (
            <>
              <p>{news}</p>
              <Toggle label={t("Keep my tours on this device")} checked={keeping && !asking} onChange={turn} />
              {asking ? (
                <div className="ask" role="alert">
                  <p>{plural(asking, "This deletes {count} tour from this device for good. The tour on the screen stays until you close the tab.", "This deletes {count} tours from this device for good. The tour on the screen stays until you close the tab.")}</p>
                  <button
                    type="button"
                    className="button danger"
                    onClick={() => {
                      setAsking(0);
                      void tour.keepTours(false);
                    }}
                  >
                    {t("Delete and stop keeping")}
                  </button>
                  <button type="button" className="button" onClick={() => setAsking(0)}>
                    {t("Go on keeping")}
                  </button>
                </div>
              ) : null}
            </>
          )}
          {asking ? null : (
            <button type="button" className="button" onClick={() => saveProject(tour)}>
              {t("Save project")}
            </button>
          )}
        </div>
      </Popover>
      <span className="unseen" role="status">
        {state === "lost" ? t("Not saved") : ""}
      </span>
    </>
  );
}

/** Before the first screenshot. */
function Beginning({ onPick, onSample }: { onPick: () => void; onSample: () => void }) {
  return (
    <div className="beginning">
      <div className="plate">
        <h2>{t("Where does your tour begin?")}</h2>
        <p>{t("Choose the screenshots of your product, drop them here, or paste one. They are put in order by their names.")}</p>
        <button type="button" className="button main" onClick={onPick}>
          <ImagePlus size={22} aria-hidden="true" />
          {t("Choose screenshots")}
        </button>
        <button type="button" className="button bare" onClick={onSample}>
          {t("Look at a sample first")}
        </button>
      </div>
    </div>
  );
}

export function Editor() {
  const lang = useLocale();
  const tour = useTour();
  const { trail, at, screen, pin, cover, mode, busy } = tour;
  const [panel, setPanel] = useState<"stop" | "look">("stop");
  const [open, setOpen] = useState<Open>(null);
  const [kind, setKind] = useState<CoverKind>("solid");
  /** Where the marker of the sign is, from the left edge of the window. */
  const [tip, setTip] = useState<number | null>(null);
  const waiting = useRef<File[]>([]);
  const narrow = useNarrow();
  const found = useMemo(() => survey(trail.screens), [trail.screens]);
  const problems = found.findings.filter(isFault).length;
  const isEmpty = tour.open && !trail.screens.length;

  const take = (files: File[]) => {
    const project = files.find((file) => /\.(json|demotrail)$/i.test(file.name));
    if (project) void tour.openProject(project);
    else void tour.addPictures(files);
  };
  const { pick, field } = useIntake({
    accept: fileTypes,
    multiple: true,
    dropText: t("Drop your screenshots, or a project file"),
    onFiles: (files) => {
      // A picture from another app can arrive before the last draft has been read.
      if (tour.open && !busy) take(files);
      else waiting.current.push(...files);
    },
  });
  useEffect(() => {
    if (tour.open && !busy && waiting.current.length) take(waiting.current.splice(0));
  });

  // The files that fit come in, and nobody should wonder where the others are.
  useEffect(() => {
    const look = (event: DragEvent) => {
      const files = [...(event.dataTransfer?.files ?? [])];
      const wrong = files.filter((file) => !accepts(fileTypes, file));
      if (wrong.length < files.length) wrongKind(wrong.map((file) => file.name));
    };
    window.addEventListener("drop", look);
    return () => window.removeEventListener("drop", look);
  }, []);

  /** From the words on a sign to the field where they are written. */
  const write = (name: "title" | "note" | "label") => {
    setPanel("stop");
    const id = { title: narrow ? "sign-title" : "stop-title", note: narrow ? "sign-note" : "stop-note", label: "marker-label" }[name];
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
  };
  const turnTo = (next: Mode) => {
    tour.setMode(next);
    if (next !== "markers") setPanel("stop");
    if (next === "markers" && cover >= 0) tour.select(at);
  };
  const turnPanel = (next: "stop" | "look") => {
    setPanel(next);
    // The look of a tour is judged on the picture, not on the map.
    if (next === "look") tour.setMode("markers");
  };
  const download = async () => {
    try {
      const show = await finished(trail, lang);
      save(await pageFile(show, trail.letters), fileName(tourName(trail), "html"));
    } catch (problem) {
      toast.error(explain(problem));
    }
  };

  const ready = tour.open && !isEmpty;
  /** On a phone the words of a stop stand on its sign, right under the picture. */
  const onSign = narrow && mode === "markers";
  const work = t("Work");
  const stops = t("Stops");
  const files = t("Files");
  const commands: Command[] = [
    { id: "undo", title: t("Undo"), group: work, keys: "mod+z", when: tour.canUndo, run: tour.undo },
    { id: "redo", title: t("Redo"), group: work, keys: ["mod+shift+z", "mod+y"], when: tour.canRedo, run: tour.redo },
    { id: "markers", title: t("Place markers"), group: work, keys: "1", when: ready, run: () => turnTo("markers") },
    { id: "covers", title: t("Cover something"), group: work, keys: "2", when: ready, run: () => turnTo("cover") },
    { id: "map", title: t("Show the map"), group: work, keys: "3", when: ready, run: () => turnTo("map") },
    { id: "marker", title: t("Add a marker"), group: work, keys: "n", when: ready && !!screen && screen.spots.length < limits.spots, run: tour.newSpot },
    { id: "remove", title: cover >= 0 ? t("Remove the cover") : t("Remove the marker"), group: work, keys: ["delete", "backspace"], when: ready && (pin >= 0 || cover >= 0), run: () => (cover >= 0 ? tour.removeCover(cover) : tour.removeSpot(pin)) },
    { id: "let-go", title: t("Choose nothing"), group: work, keys: "escape", onlyKeys: true, when: ready && (pin >= 0 || cover >= 0), run: () => tour.select(at) },
    { id: "next", title: t("Next stop"), group: stops, keys: "pagedown", when: ready && at < trail.screens.length - 1, run: () => tour.select(at + 1) },
    { id: "previous", title: t("Previous stop"), group: stops, keys: "pageup", when: ready && at > 0, run: () => tour.select(at - 1) },
    { id: "later", title: t("Move screen later"), group: stops, keys: "shift+pagedown", when: ready && at < trail.screens.length - 1, run: () => tour.move(at, at + 1) },
    { id: "earlier", title: t("Move screen earlier"), group: stops, keys: "shift+pageup", when: ready && at > 0, run: () => tour.move(at, at - 1) },
    { id: "duplicate", title: t("Duplicate screen"), group: stops, keys: "mod+d", when: ready && trail.screens.length < limits.screens, run: tour.duplicate },
    { id: "delete-stop", title: t("Delete screen"), group: stops, when: ready, run: () => tour.remove() },
    { id: "replace", title: t("Replace screenshot"), group: stops, when: ready, run: () => chooseFiles(pictureTypes, ([file]) => void tour.replacePicture(file)) },
    { id: "add", title: t("Add screens"), group: files, keys: "mod+o", when: tour.open, run: pick, also: "open import upload screenshots" },
    { id: "play", title: t("Play the tour"), group: files, keys: "space", when: ready, run: () => setOpen("play"), also: "preview present" },
    { id: "export", title: t("Download the HTML file"), group: files, keys: "mod+s", when: ready, run: () => void download(), also: "export save" },
    { id: "export-more", title: t("Website, video, picture or project"), group: files, keys: "mod+shift+s", when: ready, run: () => setOpen("site"), also: "embed code webm mp4 png export" },
    { id: "tours", title: t("Open another tour"), group: files, when: tour.open, run: () => setOpen("tours"), also: "new sample project" },
  ];
  useCommands(commands);

  const modes: { id: Mode; label: string; icon: ReactNode }[] = [
    { id: "markers", label: t("Markers"), icon: <MapPin size={19} aria-hidden="true" /> },
    { id: "cover", label: t("Covers"), icon: <SquareDashed size={19} aria-hidden="true" /> },
    { id: "map", label: t("Map"), icon: <MapIcon size={19} aria-hidden="true" /> },
  ];
  const near = panel === "look";
  const hint =
    mode === "map"
      ? ""
      : mode === "cover"
        ? t("Drag over what should not be seen.")
        : near
          ? t("This is how close visitors get.")
          : narrow
            ? screen?.spots.length
              ? ""
              : t("Tap the picture to put up a marker.")
            : pin >= 0
              ? t("Drag the marker, or move it with the arrow keys.")
              : t("Click in the picture to put up a marker.");

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only takes the focus away from fields, so that the keys work on the tour again
    <div className="work" data-mode={mode} data-empty={isEmpty || undefined} aria-busy={!tour.open || undefined} onKeyDown={(event) => event.key === "Escape" && isWriting(event.target) && (event.target as HTMLElement).blur()}>
      {field}
      <h1 className="unseen">{t("Tour editor")}</h1>
      <div className="bar">
        <div className="bar-tour">
          <button type="button" className="button bare icon" aria-label={t("Tours")} title={t("Tours")} disabled={!tour.open} onClick={() => setOpen("tours")}>
            <FolderOpen size={22} aria-hidden="true" />
          </button>
          <input className="field tour-name" aria-label={t("Tour title")} data-user-content="" dir={dirOf(trail.title)} value={trail.title} maxLength={limits.title} placeholder={t("My tour")} disabled={!tour.open} onChange={(event) => tour.look({ title: event.currentTarget.value }, "name")} />
          {ready ? <Safe tour={tour} /> : null}
        </div>
        <fieldset className="choice modes" disabled={!ready}>
          <legend className="unseen">{t("What the picture shows")}</legend>
          {modes.map(({ id, label, icon }) => (
            <label key={id}>
              <input type="radio" name="mode" checked={mode === id} onChange={() => turnTo(id)} />
              <span>
                {icon}
                {label}
                {id === "map" && problems ? (
                  <>
                    <em aria-hidden="true">{problems}</em>
                    <span className="unseen">{plural(problems, "{count} problem", "{count} problems")}</span>
                  </>
                ) : null}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="bar-back">
          <button type="button" className="button bare icon" aria-label={t("Undo")} title={`${t("Undo")} (${printed("mod+z").join("+")})`} disabled={!tour.canUndo} onClick={tour.undo}>
            <Undo2 size={22} aria-hidden="true" />
          </button>
          <button type="button" className="button bare icon" aria-label={t("Redo")} title={`${t("Redo")} (${printed("mod+shift+z").join("+")})`} disabled={!tour.canRedo} onClick={tour.redo}>
            <Redo2 size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="bar-out">
          <button type="button" className="button" disabled={!ready} onClick={() => setOpen("play")}>
            <Play size={20} aria-hidden="true" />
            {t("Play")}
          </button>
          <button type="button" className="button main" disabled={!ready} title={ready ? undefined : t("Add a screenshot first.")} onClick={() => setOpen("html")}>
            <Download size={20} aria-hidden="true" />
            {t("Download")}
          </button>
        </div>
      </div>

      <section className="stage" aria-label={t("Picture")}>
        {!tour.open ? null : isEmpty ? <Beginning onPick={pick} onSample={() => void tour.start("signs")} /> : mode === "map" ? <MapView tour={tour} found={found} onOpen={() => turnTo("markers")} /> : mode === "cover" ? <CoverStage tour={tour} kind={kind} /> : <EditStage tour={tour} near={near} onWords={write} onTip={onSign ? setTip : undefined} />}
        {ready && hint ? <p className="stage-hint">{hint}</p> : null}
        {busy ? (
          <p className="stage-busy" role="status">
            {busy}
          </p>
        ) : null}
      </section>

      {ready && onSign && !near ? (
        <SignPlate
          tour={tour}
          tip={tip}
          onMarker={(index) => {
            tour.select(at, { pin: index });
            write("label");
          }}
        />
      ) : null}

      {isEmpty ? null : (
        <section className="panel" aria-label={panel === "look" ? t("Look of the tour") : t("This stop")}>
          {ready && mode === "map" ? <MapReport tour={tour} found={found} onOpen={() => turnTo("markers")} /> : null}
          <fieldset className="tabs" disabled={!ready}>
            <legend className="unseen">{t("What to change")}</legend>
            <label>
              <input type="radio" name="panel" checked={panel === "stop"} onChange={() => turnPanel("stop")} />
              <span>{ready ? t("Stop {number}", { number: at + 1 }) : t("Stop")}</span>
            </label>
            <label>
              <input type="radio" name="panel" checked={panel === "look"} onChange={() => turnPanel("look")} />
              <span>{t("Look")}</span>
            </label>
          </fieldset>
          {ready ? panel === "stop" ? <StopPanel tour={tour} kind={kind} onKind={setKind} words={!onSign} /> : <LookPanel tour={tour} /> : null}
        </section>
      )}

      {isEmpty ? null : <Strip tour={tour} found={found} onAdd={pick} />}

      {open === "play" ? <PlayDialog trail={trail} onClose={() => setOpen(null)} /> : null}
      {open === "tours" ? <ToursDialog tour={tour} onClose={() => setOpen(null)} /> : null}
      {tour.leaving ? <LeaveDialog tour={tour} answer={tour.leaving} /> : null}
      {open && open !== "play" && open !== "tours" ? (
        <ExportDialog
          tour={tour}
          found={found}
          first={open}
          onMap={() => {
            setOpen(null);
            turnTo("map");
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}
