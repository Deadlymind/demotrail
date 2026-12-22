"use client";
import { AppWindow, NotebookText, Smartphone, X } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Player, PlayerState } from "@/engine/player";
import { playerCss } from "@/engine/player-css";
import { player } from "@/engine/run";
import type { Trail } from "@/engine/trail";
import { locale, rtl, t } from "@/i18n";
import { toast } from "@/kit";
import { dirOf } from "@/ui/direction";
import { nameOf } from "@/ui/RouteMap";
import { explain } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { playerWords } from "@/words";
import { finished, tourName } from "./out";

/** The notes of the stop that is on, what comes next, and how long it has been. */
function Notes({ trail, state, since }: { trail: Trail; state: PlayerState | null; since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const at = state?.at ?? 0;
  const screen = trail.screens[at];
  const next = state ? state.route[state.place + 1] : undefined;
  const seconds = Math.max(0, Math.round((now - since) / 1000));
  const two = new Intl.NumberFormat(locale(), { minimumIntegerDigits: 2 });
  return (
    <div className="notes">
      <p className="notes-time">
        <time>{`${two.format(Math.floor(seconds / 60))}:${two.format(seconds % 60)}`}</time>
        <span>{state ? t("Stop {at} of {all}", { at: state.place + 1, all: state.route.length }) : null}</span>
      </p>
      <h3 data-user-content="" dir={dirOf(nameOf(screen, at))}>
        {nameOf(screen, at)}
      </h3>
      {screen?.talk ? (
        <p className="notes-talk" data-user-content="" dir={dirOf(screen.talk)}>
          {screen.talk}
        </p>
      ) : (
        <p className="hint">{t("No notes for this stop. Write them in the panel, under “Notes for you”.")}</p>
      )}
      <p className="notes-next">{next === undefined ? t("This is the last stop.") : t("Next: {title}", { title: nameOf(trail.screens[next], next) })}</p>
    </div>
  );
}

/** The tour as visitors get it, large, with the presenter's notes beside it or on a second screen. */
export function PlayDialog({ trail, onClose }: { trail: Trail; onClose: () => void }) {
  const lang = useLocale();
  const box = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<Player | null>(null);
  const [state, setState] = useState<PlayerState | null>(null);
  const [phone, setPhone] = useState(false);
  const [notes, setNotes] = useState(() => trail.screens.some((screen) => screen.talk));
  const [other, setOther] = useState<Window | null>(null);
  const [since] = useState(() => Date.now());

  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  useEffect(() => {
    let active = true;
    finished(trail, lang)
      .then((show) => {
        if (!active || !root.current) return;
        run.current = player(root.current, show, playerWords(), { keys: true, onChange: setState });
      })
      .catch((problem) => active && toast.error(explain(problem)));
    return () => {
      active = false;
      run.current?.destroy();
      run.current = null;
    };
  }, [trail, lang]);

  /** The notes move to a window of their own, for a second screen. */
  const detach = () => {
    const page = window.open("", "demotrail-notes", "popup,width=560,height=720");
    if (!page) {
      toast.error(t("The browser blocked the second window. Allow windows for this page and try again."));
      return;
    }
    page.document.head.replaceChildren();
    page.document.body.replaceChildren();
    page.document.title = `${tourName(trail)} | ${t("Notes for you")}`;
    for (const sheet of document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>("link[rel=stylesheet], style")) {
      const copied = page.document.importNode(sheet, true);
      if (copied instanceof page.window.HTMLLinkElement && sheet instanceof HTMLLinkElement) copied.href = sheet.href;
      page.document.head.append(copied);
    }
    const from = document.documentElement;
    page.document.documentElement.className = from.className;
    page.document.documentElement.lang = from.lang;
    page.document.documentElement.dir = from.dir;
    page.document.body.className = "notes-window";
    page.addEventListener("pagehide", () => setOther(null));
    // The clicker works no matter which of the two windows is in front.
    page.addEventListener("keydown", (event) => {
      const [on, back] = rtl() ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
      if (event.key === on || event.key === "PageDown" || event.key === " ") run.current?.next();
      else if (event.key === back || event.key === "PageUp") run.current?.back();
    });
    setOther(page);
  };
  useEffect(() => () => other?.close(), [other]);

  const sheet = <Notes trail={trail} state={state} since={since} />;
  return (
    <dialog ref={box} className="theatre" aria-label={t("Tour preview")} onClose={onClose}>
      <style href="dt-player" precedence="default">
        {playerCss}
      </style>
      <header>
        <strong data-user-content="" dir={dirOf(tourName(trail))}>
          {tourName(trail)}
        </strong>
        <div className="theatre-tools">
          <button type="button" className="button bare" aria-pressed={phone} onClick={() => setPhone(!phone)}>
            <Smartphone size={20} aria-hidden="true" />
            <span>{t("As on a phone")}</span>
          </button>
          <button type="button" className="button bare" aria-pressed={notes} onClick={() => setNotes(!notes)}>
            <NotebookText size={20} aria-hidden="true" />
            <span>{t("Notes")}</span>
          </button>
          {notes && !other ? (
            <button type="button" className="button bare theatre-window" onClick={detach}>
              <AppWindow size={20} aria-hidden="true" />
              <span>{t("Notes in a second window")}</span>
            </button>
          ) : null}
          <button type="button" className="button icon bare" aria-label={t("Close")} onClick={() => box.current?.close()}>
            <X size={24} aria-hidden="true" />
          </button>
        </div>
      </header>
      <div className="theatre-room" data-phone={phone || undefined} data-notes={(notes && !other) || undefined}>
        <div className="theatre-stage" data-preview="" style={{ "--dt-font": trail.letters ? "var(--type)" : undefined } as CSSProperties}>
          <div ref={root} />
        </div>
        {notes && !other ? <aside aria-label={t("Notes for you")}>{sheet}</aside> : null}
      </div>
      {other ? createPortal(sheet, other.document.body) : null}
    </dialog>
  );
}
