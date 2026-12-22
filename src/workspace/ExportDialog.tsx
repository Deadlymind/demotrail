"use client";
import { Check, Copy, Download, FileCode2, Film, FolderDown, Globe, Image as ImageIcon, Square, TriangleAlert } from "lucide-react";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { embedCode, type Shape, shapes, tidyAddress } from "@/engine/embed";
import type { Film as Reel } from "@/engine/film";
import type { Show } from "@/engine/player";
import { projectText } from "@/engine/trail";
import type { Survey } from "@/engine/ways";
import type { VideoKind } from "@/engine/video";
import { locale, plural, t } from "@/i18n";
import { copy, fileName, readableSize, save, SendMenu, toast } from "@/kit";
import { Dialog } from "@/ui/Dialog";
import { Choice, Range } from "@/ui/fields";
import { nameOf } from "@/ui/RouteMap";
import { explain } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { type Cut, filmOf, finished, pageFile, stillOf, tourName } from "./out";
import type { Tour } from "./useTour";

export type Format = "html" | "site" | "video" | "picture" | "project";

const signs: { id: Format; title: string; icon: ReactNode }[] = [
  { id: "html", title: "HTML file", icon: <FileCode2 size={22} aria-hidden="true" /> },
  { id: "site", title: "Your website", icon: <Globe size={22} aria-hidden="true" /> },
  { id: "video", title: "Video", icon: <Film size={22} aria-hidden="true" /> },
  { id: "picture", title: "Picture", icon: <ImageIcon size={22} aria-hidden="true" /> },
  { id: "project", title: "Project file", icon: <FolderDown size={22} aria-hidden="true" /> },
];

/** The finished tour, made once while the dialog is open. */
function useFinished(tour: Tour) {
  const lang = useLocale();
  const { trail } = tour;
  const [show, setShow] = useState<Show | null>(null);
  const [page, setPage] = useState<Blob | null>(null);
  useEffect(() => {
    let active = true;
    const make = async () => {
      const made = await finished(trail, lang);
      if (!active) return;
      setShow(made);
      const file = await pageFile(made, trail.letters);
      if (active) setPage(file);
    };
    make().catch((problem) => toast.error(explain(problem)));
    return () => {
      active = false;
    };
  }, [trail, lang]);
  return { show, page };
}

/** Saves a file. What came of it stays beside the button, with the apps that can take it from there. */
function useSaved(sends = true): [ReactNode, (blob: Blob, name: string) => void] {
  const [saved, setSaved] = useState<{ blob: Blob; name: string } | null>(null);
  return [
    <div className="result" key="result">
      <p role="status">
        {saved ? (
          <>
            <Check size={20} aria-hidden="true" />
            <span>{t("Saved {name}, {size}", { name: saved.name, size: readableSize(saved.blob.size) })}</span>
          </>
        ) : null}
      </p>
      {saved && sends ? <SendMenu className="button" like={{ name: saved.name, type: saved.blob.type }} make={() => [new File([saved.blob], saved.name, { type: saved.blob.type })]} /> : null}
    </div>,
    (blob, name) => {
      save(blob, name, { quiet: true });
      setSaved({ blob, name });
    },
  ];
}

type Still = { of: string; url: string; blob: Blob; w: number; h: number };
/** One stop as a picture. The last one stays until the next is ready, and `isNew` says that it is. */
function useStill(show: Show | null, at: number, cut: Cut) {
  const [made, setMade] = useState<Still | null>(null);
  const of = `${at} ${cut}`;
  useEffect(() => {
    let active = true;
    const make = async () => {
      if (!show?.stops[at]) return;
      const board = await stillOf(show, at, cut);
      const blob = await new Promise<Blob | null>((done) => board.toBlob(done, "image/png"));
      if (active && blob) setMade({ of, url: URL.createObjectURL(blob), blob, w: board.width, h: board.height });
    };
    make().catch((problem) => active && toast.error(explain(problem)));
    return () => {
      active = false;
    };
  }, [show, at, cut, of]);
  const url = made?.url ?? "";
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return { made, isNew: made?.of === of };
}

/** How the tour begins, to see what is about to leave the house. */
function First({ made }: { made: Still | null }) {
  return (
    <div className="reel" style={{ "--ratio": made ? made.w / made.h : 1.6 } as CSSProperties}>
      {/* biome-ignore lint/performance/noImgElement: made in this tab a moment ago */}
      {made ? <img src={made.url} alt={t("The first stop of the tour")} /> : null}
    </div>
  );
}

function HtmlPane({ tour, found, first, page, onMap }: { tour: Tour; found: Survey; first: Still | null; page: Blob | null; onMap: () => void }) {
  const { trail } = tour;
  const [result, keep] = useSaved();
  const covers = trail.screens.reduce((sum, screen) => sum + screen.covers.length, 0);
  const lost = found.reached.filter((one) => !one).length;
  return (
    <>
      <p>{t("One file with the pictures, the letters and the player in it. Mail it, put it on any web space, or open it without internet.")}</p>
      <First made={first} />
      <ul className="facts">
        <li>{plural(trail.screens.length, "{count} stop", "{count} stops")}</li>
        {covers ? <li>{plural(covers, "{count} cover, painted into the picture", "{count} covers, painted into the pictures")}</li> : null}
        <li>{page ? readableSize(page.size) : t("Packing the file")}</li>
      </ul>
      {lost ? (
        <p className="warning">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>{plural(lost, "Nobody gets to {count} of the stops.", "Nobody gets to {count} of the stops.")}</span>
          <button type="button" className="button bare" onClick={onMap}>
            {t("Look at the map")}
          </button>
        </p>
      ) : null}
      <div className="row export-do">
        <button type="button" className="button main" disabled={!page} onClick={() => page && keep(page, fileName(tourName(trail), "html"))}>
          <Download size={20} aria-hidden="true" />
          {t("Download the file")}
        </button>
        {result}
      </div>
    </>
  );
}

function SitePane({ tour, page }: { tour: Tour; page: Blob | null }) {
  const [inside, setInside] = useState(false);
  const [address, setAddress] = useState("");
  const [shape, setShape] = useState<Shape>(tour.trail.frame === "Phone" ? "phone" : "wide");
  const [width, setWidth] = useState<number>(shapes[shape].width);
  const [text, setText] = useState("");
  useEffect(() => {
    let active = true;
    if (inside && page) void page.text().then((read) => active && setText(read));
    return () => {
      active = false;
    };
  }, [inside, page]);
  const title = tourName(tour.trail);
  const code = embedCode({ title, source: inside ? { page: text } : { address: tidyAddress(address) }, shape, width });
  const isReady = inside ? text !== "" : address.trim() !== "";
  const names: Record<Shape, string> = { wide: t("Wide"), square: t("Square"), phone: t("Upright") };
  const { w, h } = shapes[shape];
  return (
    <>
      <p>{t("A few lines of code show the tour in a blog, a help centre or a shop. It shrinks with the page around it.")}</p>
      <Choice
        legend={t("Where the tour lives")}
        name="embed-source"
        value={inside ? "inside" : "address"}
        options={[
          { value: "address", label: t("At an address") },
          { value: "inside", label: page ? t("In the code, {size}", { size: readableSize(page.size) }) : t("In the code") },
        ]}
        onChange={(value) => setInside(value === "inside")}
      />
      {inside ? (
        <p className="hint">{t("Nothing to upload, but the code is as long as the file. Good for pages that take any HTML.")}</p>
      ) : (
        <label className="labelled">
          <span>{t("Address of the HTML file")}</span>
          <input className="field" dir="ltr" inputMode="url" autoComplete="off" spellCheck={false} placeholder="https://example.com/tour.html" value={address} onChange={(event) => setAddress(event.currentTarget.value)} />
          <small>{t("Download the file first and put it on your web space.")}</small>
        </label>
      )}
      <div className="sizes">
        <Choice
          legend={t("Shape")}
          name="embed-shape"
          value={shape}
          options={(Object.keys(shapes) as Shape[]).map((value) => ({ value, label: names[value] }))}
          onChange={(value) => {
            setShape(value);
            setWidth(shapes[value].width);
          }}
        />
        <Range label={t("Widest")} unit="px" min={280} max={1400} step={10} value={width} note={t("{width} × {height} pixels where there is room", { width, height: Math.round((width * h) / w) })} onChange={setWidth} />
      </div>
      <pre className="code" data-user-content="">
        <code>{isReady ? (inside ? `${code.slice(0, 220)}…` : code) : embedCode({ title, source: { address: "…" }, shape, width })}</code>
      </pre>
      <div className="row export-do">
        <button type="button" className="button main" disabled={!isReady} title={isReady ? undefined : t("Type the address of the file first.")} onClick={() => void copy(code, t("Copied the embed code"))}>
          <Copy size={20} aria-hidden="true" />
          {t("Copy the code")}
        </button>
        {isReady ? null : <small>{t("Type the address of the file first.")}</small>}
      </div>
    </>
  );
}

const sizes = {
  large: { w: 1920, h: 1080 },
  small: { w: 1280, h: 720 },
  square: { w: 1080, h: 1080 },
  upright: { w: 1080, h: 1920 },
} as const;
type FilmSize = keyof typeof sizes;

function VideoPane({ tour, show }: { tour: Tour; show: Show | null }) {
  const [size, setSize] = useState<FilmSize>(tour.trail.frame === "Phone" ? "upright" : "large");
  const [kinds, setKinds] = useState<VideoKind[] | null>(null);
  const [kind, setKind] = useState<VideoKind>("mp4");
  const [reel, setReel] = useState<Reel | null>(null);
  const [time, setTime] = useState(1.4);
  const [part, setPart] = useState<number | null>(null);
  const [made, setMade] = useState<{ blob: Blob; url: string; ending: string } | null>(null);
  const [result, keep] = useSaved();
  const board = useRef<HTMLCanvasElement>(null);
  const stop = useRef<AbortController | null>(null);
  const { w, h } = sizes[size];

  useEffect(() => {
    let active = true;
    void import("@/engine/video").then(async ({ videoKinds }) => {
      const list = await videoKinds(w, h);
      if (!active) return;
      setKinds(list);
      setKind((now) => (list.includes(now) ? now : (list[0] ?? now)));
    });
    return () => {
      active = false;
    };
  }, [w, h]);
  useEffect(() => {
    let active = true;
    setMade(null);
    if (show) void filmOf(show, w, h).then((film) => active && setReel(film), (problem) => active && toast.error(explain(problem)));
    return () => {
      active = false;
    };
  }, [show, w, h]);
  useEffect(() => {
    const pen = board.current?.getContext("2d");
    if (reel && pen && !made) reel.draw(pen, Math.min(time * 1000, reel.seconds * 1000 - 1));
  }, [reel, time, made]);
  useEffect(() => () => stop.current?.abort(), []);
  const url = made?.url ?? "";
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const make = async () => {
    if (!reel) return;
    const abort = new AbortController();
    stop.current = abort;
    setMade(null);
    setPart(0);
    try {
      const { record } = await import("@/engine/video");
      const blob = await record(reel, { kind, signal: abort.signal, onProgress: setPart });
      setMade({ blob, url: URL.createObjectURL(blob), ending: kind });
    } catch (problem) {
      if (!abort.signal.aborted) toast.error(explain(problem));
    } finally {
      setPart(null);
    }
  };
  if (kinds?.length === 0) return <p className="warning">{t("This browser cannot make videos. Chrome, Edge, Firefox and Safari can in their newest versions.")}</p>;
  const isBusy = part !== null;
  const names: Record<FilmSize, string> = { large: "1920 × 1080", small: "1280 × 720", square: "1080 × 1080", upright: "1080 × 1920" };
  const clock = (seconds: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(seconds);
  return (
    <>
      <p>{t("The main way through the tour as a film without sound. It follows the first marker of every stop.")}</p>
      <div className="reel" style={{ "--ratio": w / h } as CSSProperties}>
        {made ? (
          // biome-ignore lint/a11y/useMediaCaption: the film has no sound, its words are in the picture
          <video src={made.url} controls muted playsInline aria-label={t("Video of the tour")} />
        ) : (
          <canvas ref={board} width={w} height={h} role="img" aria-label={t("A moment of the video")} />
        )}
      </div>
      {made ? null : (
        <label className="scrub">
          <span className="unseen">{t("Moment")}</span>
          <input type="range" min={0} max={reel?.seconds ?? 1} step={0.05} value={Math.min(time, reel?.seconds ?? 1)} disabled={!reel || isBusy} style={{ "--part": `${(Math.min(time, reel?.seconds ?? 1) / (reel?.seconds ?? 1)) * 100}%` } as CSSProperties} onChange={(event) => setTime(Number(event.currentTarget.value))} />
          <span>{reel ? t("{seconds} seconds long", { seconds: clock(reel.seconds) }) : ""}</span>
        </label>
      )}
      <fieldset className="plain" disabled={isBusy}>
        <Choice legend={t("Size")} name="film-size" value={size} options={(Object.keys(sizes) as FilmSize[]).map((value) => ({ value, label: names[value] }))} onChange={setSize} />
        {kinds && kinds.length > 1 ? (
          <Choice
            legend={t("Kind of file")}
            name="film-kind"
            value={kind}
            options={kinds.map((value) => ({ value, label: value === "mp4" ? "MP4" : "WebM" }))}
            onChange={(value) => {
              setKind(value);
              setMade(null);
            }}
          />
        ) : null}
      </fieldset>
      <div className="row export-do">
        {made ? (
          <>
            <button type="button" className="button main" onClick={() => keep(made.blob, fileName(tourName(tour.trail), made.ending))}>
              <Download size={20} aria-hidden="true" />
              {t("Download, {size}", { size: readableSize(made.blob.size) })}
            </button>
            {result}
          </>
        ) : isBusy ? (
          <div className="working">
            <progress value={part} max={1} aria-label={t("Making the video")} />
            <button type="button" className="button" onClick={() => stop.current?.abort()}>
              <Square size={18} aria-hidden="true" />
              {t("Cancel, {percent} % done", { percent: Math.round(part * 100) })}
            </button>
          </div>
        ) : (
          <button type="button" className="button main" disabled={!reel || !kinds} onClick={() => void make()}>
            <Film size={20} aria-hidden="true" />
            {t("Make the video")}
          </button>
        )}
      </div>
    </>
  );
}

function PicturePane({ tour, show }: { tour: Tour; show: Show | null }) {
  const { trail } = tour;
  const [at, setAt] = useState(tour.at);
  const [cut, setCut] = useState<Cut>("whole");
  const { made, isNew } = useStill(show, at, cut);
  const [result, keep] = useSaved(false);
  // An older picture is not given away under the new name.
  const still = isNew ? made : null;
  const name = fileName(`${tourName(trail)} ${at + 1}`, "png");
  return (
    <>
      <p>{t("One stop as a picture, for a manual or a message. Covers are painted over here too.")}</p>
      <div className="reel" style={{ "--ratio": made ? made.w / made.h : 1.6 } as CSSProperties}>
        {/* biome-ignore lint/performance/noImgElement: made in this tab a moment ago */}
        {made ? <img src={made.url} alt={t("Picture of the stop")} width={made.w} height={made.h} /> : null}
      </div>
      <label className="labelled">
        <span>{t("Stop")}</span>
        <select
          className="field"
          value={at}
          onChange={(event) => {
            setAt(Number(event.currentTarget.value));
            setCut((now) => (now === "close" ? "whole" : now));
          }}
        >
          {trail.screens.map((screen, index) => (
            <option key={screen.id} value={index} data-user-content="">{`${index + 1}. ${nameOf(screen, index)}`}</option>
          ))}
        </select>
      </label>
      <Choice
        legend={t("What is in it")}
        name="still-cut"
        value={cut}
        options={[
          { value: "whole" as Cut, label: t("Whole screen with its sign") },
          // Only where the tour comes closer than the whole screen.
          ...((trail.screens[at].zoom ?? trail.zoom) > 1 && trail.screens[at].spots.length ? [{ value: "close" as Cut, label: t("Cropped to the marker") }] : []),
          { value: "plain" as Cut, label: t("Only the screenshot") },
        ]}
        onChange={setCut}
      />
      <div className="row export-do" data-full="">
        <button type="button" className="button main" disabled={!still} onClick={() => still && keep(still.blob, name)}>
          <Download size={20} aria-hidden="true" />
          {t("Download the picture")}
        </button>
        <button type="button" className="button" disabled={!still} onClick={() => still && void copy(still.blob, t("Copied the picture"))}>
          <Copy size={20} aria-hidden="true" />
          {t("Copy")}
        </button>
        <SendMenu className="button" disabled={!still} like={{ name, type: "image/png" }} make={() => (still ? [new File([still.blob], name, { type: "image/png" })] : [])} />
        {result}
      </div>
    </>
  );
}

const projectFile = ({ trail }: Tour): [Blob, string] => [new Blob([projectText(trail)], { type: "application/json" }), fileName(tourName(trail), "demotrail.json")];
export const saveProject = (tour: Tour): void => save(...projectFile(tour), { next: [] });

function ProjectPane({ tour, first }: { tour: Tour; first: Still | null }) {
  const { screens } = tour.trail;
  const [result, keep] = useSaved(false);
  return (
    <>
      <p>{t("Everything you need to go on working: on another device, or together with someone else. Open it again under Tours.")}</p>
      <First made={first} />
      {screens.some((screen) => screen.covers.length || screen.talk) ? (
        <p className="warning">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>{t("It contains your notes and the pictures without their covers. Give it only to people who may see them.")}</span>
        </p>
      ) : null}
      <div className="row export-do">
        <button type="button" className="button main" onClick={() => keep(...projectFile(tour))}>
          <Download size={20} aria-hidden="true" />
          {t("Save project")}
        </button>
        {result}
      </div>
    </>
  );
}

/** Signposts to everything a tour can become. */
export function ExportDialog({ tour, found, first, onMap, onClose }: { tour: Tour; found: Survey; first: Format; onMap: () => void; onClose: () => void }) {
  const [format, setFormat] = useState<Format>(first);
  const { show, page } = useFinished(tour);
  const { made } = useStill(show, 0, "close");
  return (
    <Dialog title={t("Where should it go?")} className="export" onClose={onClose}>
      <div className="export-body">
        <fieldset className="posts">
          <legend className="unseen">{t("Kind of export")}</legend>
          {signs.map(({ id, title, icon }) => (
            <label key={id}>
              <input type="radio" name="format" checked={format === id} onChange={() => setFormat(id)} />
              <span>
                {icon}
                <b>{t(title)}</b>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="export-pane" key={format}>
          {format === "html" ? <HtmlPane tour={tour} found={found} first={made} page={page} onMap={onMap} /> : null}
          {format === "site" ? <SitePane tour={tour} page={page} /> : null}
          {format === "video" ? <VideoPane tour={tour} show={show} /> : null}
          {format === "picture" ? <PicturePane tour={tour} show={show} /> : null}
          {format === "project" ? <ProjectPane tour={tour} first={made} /> : null}
        </div>
      </div>
    </Dialog>
  );
}
