"use client";
import { Check, Copy, Download, Film, Square } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { embedCode } from "@/engine/embed";
import { toShow } from "@/engine/pictures";
import type { Show } from "@/engine/player";
import { rtl, t } from "@/i18n";
import { copy, fileName, readableSize, save, toast } from "@/kit";
import { Plate } from "@/ui/Plate";
import { useLocale } from "@/use-locale";
import { playerWords } from "@/words";
import { homeTrail, type Own, withOwn } from "./tour";

function Board({ title, text, children, action }: { title: string; text: string; children?: ReactNode; action: ReactNode }) {
  return (
    <li className="board">
      <Plate className="board-plate" deep={54}>
        <div className="board-text">
          <h3>{title}</h3>
          <p>{text}</p>
          {children}
        </div>
        <div className="board-action">{action}</div>
      </Plate>
    </li>
  );
}

/** Three boards on one post. Each of them makes the real thing from the tour above. */
export function Places({ own }: { own: Own | null }) {
  const lang = useLocale();
  const field = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [page, setPage] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);
  const [film, setFilm] = useState<{ part: number } | { url: string; blob: Blob; ending: string; took: number } | null>(null);
  const stop = useRef<AbortController | null>(null);

  const tour = async (): Promise<Show> => ({ ...withOwn(await toShow(homeTrail(), lang, rtl()), own), ground: "light" });

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "300px" });
    if (field.current) watch.observe(field.current);
    return () => watch.disconnect();
  }, []);

  const makePage = async () => {
    const [{ pageOf }, { packLetters }, show] = await Promise.all([import("@/engine/page"), import("@/engine/fonts"), tour()]);
    const words = playerWords();
    const letters = [show.title, ...show.stops.flatMap((one) => [one.title, one.note]), ...Object.values(words), "0123456789"].join(" ");
    return new Blob([pageOf(show, words, await packLetters(letters))], { type: "text/html" });
  };
  // Made as soon as it comes into view, so that the board can say how large the file is.
  // biome-ignore lint/correctness/useExhaustiveDependencies: made again when the language or the marker changes
  useEffect(() => {
    if (!near) return;
    let active = true;
    const timer = setTimeout(() => void makePage().then((made) => active && setPage(made)), 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [near, lang, own]);
  useEffect(() => () => stop.current?.abort(), []);
  const url = film && "url" in film ? film.url : "";
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const name = t("Follow the signs");
  const code = embedCode({ title: name, source: { address: "https://example.com/tour.html" }, shape: "wide", width: 960 });

  const record = async () => {
    const abort = new AbortController();
    stop.current = abort;
    setFilm({ part: 0 });
    const began = performance.now();
    try {
      const [{ makeFilm }, { record: make, videoKinds }, { pageFont }] = await Promise.all([import("@/engine/film"), import("@/engine/video"), import("@/engine/fonts")]);
      const [kind] = await videoKinds();
      if (!kind) {
        setFilm(null);
        toast.error(t("This browser cannot make videos. Chrome, Edge, Firefox and Safari can in their newest versions."));
        return;
      }
      const made = await makeFilm({ ...(await tour()), delay: 2 }, { width: 1280, height: 800, font: pageFont() });
      const blob = await make(made, { kind, signal: abort.signal, onProgress: (part) => setFilm({ part }) });
      setFilm({ url: URL.createObjectURL(blob), blob, ending: kind, took: (performance.now() - began) / 1000 });
    } catch (problem) {
      setFilm(null);
      if (!abort.signal.aborted) toast.error(problem instanceof Error ? t(problem.message) : t("The video could not be made."));
    }
  };

  return (
    <section ref={field} className="places" aria-labelledby="places-title">
      <div className="page">
        <h2 id="places-title">{t("Three places a tour can live")}</h2>
        <p className="places-lead">{own ? t("Try them with the tour from the top of this page. Your marker is in it.") : t("Try them with the tour from the top of this page.")}</p>
        <ul className="boards">
          <Board
            title={t("One HTML file")}
            text={t("Pictures, letters and player in a single file. Mail it, put it on any web space, or open it from a USB stick without internet.")}
            action={
              <button type="button" className="button" disabled={!page} onClick={() => page && save(page, fileName(name, "html"))}>
                <Download size={20} aria-hidden="true" />
                {page ? t("Download, {size}", { size: readableSize(page.size) }) : t("Packing the file")}
              </button>
            }
          />
          <Board
            title={t("Part of your own page")}
            text={t("A few lines of code show the tour in a blog, a help centre or a shop. It adapts to the room it gets.")}
            action={
              <button
                type="button"
                className="button"
                onClick={async () => {
                  if (!(await copy(code, t("Copied the embed code")))) return;
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
                {t("Copy the code")}
              </button>
            }
          >
            {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the code can be scrolled sideways, which needs focus on the keyboard */}
            <pre tabIndex={0} aria-label={t("Embed code")}>
              <code>{code}</code>
            </pre>
          </Board>
          <Board
            title={t("A video")}
            text={t("The main way through the tour as a film, for slides and social media. Your browser draws it, faster than you could watch it.")}
            action={
              film && "url" in film ? (
                <button type="button" className="button" onClick={() => save(film.blob, fileName(name, film.ending))}>
                  <Download size={20} aria-hidden="true" />
                  {t("Download, {size}", { size: readableSize(film.blob.size) })}
                </button>
              ) : film ? (
                <button type="button" className="button" onClick={() => stop.current?.abort()}>
                  <Square size={18} aria-hidden="true" />
                  {t("Stop at {percent} %", { percent: Math.round(film.part * 100) })}
                </button>
              ) : (
                <button type="button" className="button" onClick={() => void record()}>
                  <Film size={20} aria-hidden="true" />
                  {t("Make the video")}
                </button>
              )
            }
          >
            {film && "url" in film ? (
              // biome-ignore lint/a11y/useMediaCaption: the film has no sound, its words are in the picture
              <video src={film.url} controls muted playsInline aria-label={t("Video of the tour")} />
            ) : null}
          </Board>
        </ul>
      </div>
    </section>
  );
}
