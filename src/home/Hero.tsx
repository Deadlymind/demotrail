"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { onPicture } from "@/engine/trail";
import { toShow } from "@/engine/pictures";
import { makePlayer, type Player, type PlayerState, type Show } from "@/engine/player";
import { playerCss } from "@/engine/player-css";
import { makeStage } from "@/engine/stage";
import { makeWays } from "@/engine/ways";
import { rtl, t } from "@/i18n";
import { isWriting } from "@/kit";
import { useLocale } from "@/use-locale";
import { playerWords } from "@/words";
import { homeTrail, type Own, ownKey, withOwn } from "./tour";

const player = makePlayer(makeStage(), makeWays());

export function Hero({ own, onOwn }: { own: Own | null; onOwn: (own: Own | null) => void }) {
  const lang = useLocale();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words in the tour change with the language
  const trail = useMemo(homeTrail, [lang]);
  const [show, setShow] = useState<Show | null>(null);
  const [state, setState] = useState<PlayerState | null>(null);
  const field = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<{ player: Player; lang: string } | null>(null);
  const last = trail.screens.length - 1;
  const at = state?.at ?? 0;
  const placing = at === last;

  useEffect(() => {
    let active = true;
    void toShow(trail, lang, rtl()).then((made) => active && setShow(made));
    return () => {
      active = false;
    };
  }, [trail, lang]);

  useEffect(() => {
    if (!show || !root.current) return;
    const now = withOwn(show, own);
    if (run.current?.lang === show.lang) {
      run.current.player.update(now);
      return;
    }
    const start = run.current?.player.state().at ?? 0;
    run.current?.player.destroy();
    run.current = { lang: show.lang, player: player(root.current, now, playerWords(), { controls: false, line: false, start, onChange: setState }) };
  }, [show, own]);
  useEffect(
    () => () => {
      run.current?.player.destroy();
      run.current = null;
    },
    [],
  );

  // The arrow keys lead through the tour as long as it is on the screen.
  useEffect(() => {
    const press = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isWriting(target) || document.querySelector("dialog:modal")) return;
      if (target !== document.body && !field.current?.contains(target)) return;
      if ((field.current?.getBoundingClientRect().bottom ?? 0) < innerHeight * 0.4) return;
      const way = { ArrowRight: rtl() ? -1 : 1, ArrowLeft: rtl() ? 1 : -1 }[event.key];
      if (!way) return;
      event.preventDefault();
      if (way > 0) run.current?.player.next();
      else run.current?.player.back();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  const put = (x: number, y: number) => {
    onOwn({ ...onPicture(x, y), text: own?.text ?? "" });
    // The pointer walks over to the new marker once it is there.
    if (!own) requestAnimationFrame(() => run.current?.player.go(last));
  };
  const click = (event: MouseEvent) => {
    if (!placing || (event.target as HTMLElement).closest(".dt-sign, .dt-reach")) return;
    if ((event.target as HTMLElement).closest(".dt-mark")) {
      // The visitor's own marker leads on, like every other one: into the editor.
      event.preventDefault();
      event.stopPropagation();
      keep();
      location.href = "/editor/";
      return;
    }
    const place = run.current?.player.locate(event.clientX, event.clientY);
    if (place) put(place.x, place.y);
  };
  const nudge = (event: KeyboardEvent) => {
    const way = { ArrowRight: [2, 0], ArrowLeft: [-2, 0], ArrowDown: [0, 2], ArrowUp: [0, -2] }[event.key];
    if (!own || !placing || !way || !(event.target as HTMLElement).closest(".dt-mark")) return;
    event.preventDefault();
    event.stopPropagation();
    onOwn({ ...own, ...onPicture(own.x + way[0], own.y + way[1]) });
  };
  const keep = () => {
    if (own) sessionStorage.setItem(ownKey, JSON.stringify(own));
  };

  return (
    <section ref={field} className="hero on-blue" aria-labelledby="hero-title">
      <style href="dt-player" precedence="default">
        {playerCss}
      </style>
      <div className="hero-head">
        <h1 id="hero-title">{t("Turn screenshots into a tour people can follow")}</h1>
        <div className="hero-lead" aria-live="polite">
          {!placing ? (
            <p>{t("Follow the yellow marker. It leads through a tour made with DemoTrail, and at the last stop you put up a marker of your own.")}</p>
          ) : own ? (
            <label className="hero-own">
              <span>{t("What does your sign say?")}</span>
              <input value={own.text} maxLength={60} placeholder={t("Your sign")} onChange={(event) => onOwn({ ...own, text: event.currentTarget.value })} />
              <small>{t("Click somewhere else in the picture to move the marker.")}</small>
            </label>
          ) : (
            <div className="hero-own">
              <p>{t("Your turn. Click in the picture where people should look.")}</p>
              <button type="button" className="button" onClick={() => put(50, 45)}>
                {t("Put it in the middle")}
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="hero-line">
        <nav aria-label={t("Stops of this tour")}>
          <ol style={{ "--at": at, "--all": trail.screens.length } as CSSProperties}>
            {trail.screens.map((screen, index) => (
              <li key={screen.id} data-been={index < at || undefined}>
                <button type="button" aria-current={index === at ? "step" : undefined} onClick={() => run.current?.player.go(index)}>
                  <i aria-hidden="true" />
                  <span>{screen.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <a className="hero-go" href="/editor/" onClick={keep}>
          <span>{own ? t("Keep it and open the editor") : t("Make your own tour")}</span>
        </a>
      </div>
      <div className="hero-scene">
        <button type="button" className="hero-step" aria-label={t("Back")} disabled={at === 0} onClick={() => run.current?.player.back()}>
          <ChevronLeft size={30} strokeWidth={3} aria-hidden="true" />
        </button>
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the button above does the same from the keyboard */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: only the picture inside reacts */}
        <div className="hero-stage" data-placing={placing || undefined} data-preview="" onClickCapture={click} onKeyDownCapture={nudge}>
          <div ref={root} className="hero-player" />
          {state ? null : (
            <div className="hero-first">
              {/* biome-ignore lint/performance/noImgElement: drawn in code, there is nothing to optimise */}
              <img src={trail.screens[0].src} alt="" width={1200} height={750} />
            </div>
          )}
        </div>
        <button type="button" className="hero-step" aria-label={at === last ? t("Start again") : t("Next")} onClick={() => run.current?.player.next()}>
          <ChevronRight size={30} strokeWidth={3} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
