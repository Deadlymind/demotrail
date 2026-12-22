"use client";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { ink, outline, wordsOf } from "@/engine/stage";
import { limits } from "@/engine/trail";
import { goal } from "@/engine/ways";
import { t } from "@/i18n";
import { dirOf } from "@/ui/direction";
import { nameOf } from "@/ui/RouteMap";
import { papers } from "./LookPanel";
import type { Tour } from "./useTour";

/**
 * The sign of the chosen stop on a phone, below the picture. Its words are
 * written where they will stand, in the shape and the colours of the tour.
 * `tip` is where its marker is, measured from the left edge of the window.
 */
export function SignPlate({ tour, tip, onMarker }: { tour: Tour; tip: number | null; onMarker: (index: number) => void }) {
  const { trail, at, pin, screen } = tour;
  const dir = dirOf(wordsOf(screen));
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ left: number; w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([{ target }]) => {
      const { left, width, height } = target.getBoundingClientRect();
      setSize({ left, w: width, h: height });
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
  if (!screen) return null;
  const { look, ground, sign, accent, screens } = trail;
  const isCard = look === "callout";
  const colour = isCard ? "#ffffff" : ground === "sign" ? ink(sign) : sign;
  const letters = isCard ? "#0a1b3d" : ground === "sign" ? sign : ink(sign);
  const drawn = size && outline(look, tip === null ? "none" : "bottom", size.w, size.h, Math.min(Math.max((tip ?? 0) - size.left, 34), size.w - 34));
  const several = screen.spots.length > 1;
  return (
    <section className="sign-plate" aria-label={t("Sign of this stop")} style={{ "--colour": colour, "--letters": letters, background: papers[ground](sign) } as CSSProperties}>
      <div ref={box}>
        {drawn ? (
          <svg aria-hidden="true">
            <path fill={colour} stroke={isCard ? "#93a5cc" : "none"} d={drawn.shape} />
            <path fill="none" stroke={letters} strokeWidth={2.5} d={drawn.line} />
            {isCard ? <path stroke={accent} strokeWidth={7} d={`M0 3.5H${size.w}`} /> : null}
          </svg>
        ) : null}
        <label>
          <span>{t("What does your sign say?")}</span>
          <input id="sign-title" data-user-content="" dir={dir} value={screen.title} maxLength={limits.title} enterKeyHint="done" autoComplete="off" placeholder={t("Stop {number}", { number: at + 1 })} onChange={(event) => tour.editScreen({ title: event.currentTarget.value }, "title")} />
        </label>
        <textarea id="sign-note" aria-label={t("Text")} data-user-content="" dir={dir} value={screen.note} maxLength={limits.note} rows={1} placeholder={t("What should people notice here?")} onChange={(event) => tour.editScreen({ note: event.currentTarget.value }, "note")} />
        {several ? (
          <ol dir={dir}>
            {screen.spots.map((spot, index) => {
              const to = goal(screens, at, spot.target);
              const name = spot.label || (to === -2 ? spot.target : to === -1 ? t("The end of the tour") : nameOf(screens[to], to));
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: markers have no name of their own
                <li key={index}>
                  <button type="button" aria-pressed={index === pin} onClick={() => onMarker(index)}>
                    <b style={{ background: accent, color: ink(accent) }}>{index + 1}</b>
                    <span data-user-content="" dir={dirOf(name)}>
                      {name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}
      </div>
    </section>
  );
}
