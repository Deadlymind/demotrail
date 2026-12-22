"use client";
import { useMemo } from "react";
import { ink, outline } from "@/engine/stage";
import { type Frame, frames, type Ground, grounds, type Look, looks, type Trail } from "@/engine/trail";
import { rtl, t } from "@/i18n";
import { Choice, Colour, Range, Toggle } from "@/ui/fields";
import type { Tour } from "./useTour";

type Dress = Pick<Trail, "look" | "ground" | "sign" | "accent">;

/** Ways to dress a tour. Each one is a kind of sign people already know. */
export const themes: readonly (Dress & { name: string })[] = [
  { name: "Motorway", look: "signpost", ground: "light", sign: "#0b4fc4", accent: "#ffc400" },
  { name: "Hiking trail", look: "signpost", ground: "light", sign: "#ffd21f", accent: "#d92b1c" },
  { name: "Emergency exit", look: "signpost", ground: "light", sign: "#0b7a4b", accent: "#7be3ab" },
  { name: "Roadworks", look: "signpost", ground: "light", sign: "#ff7a1a", accent: "#0a1b3d" },
  { name: "Museum", look: "callout", ground: "light", sign: "#0a1b3d", accent: "#c8321f" },
  { name: "Comic", look: "bubble", ground: "light", sign: "#4a2fa8", accent: "#ff8f70" },
  { name: "Night bus", look: "signpost", ground: "dark", sign: "#eef3fc", accent: "#ffc400" },
  { name: "Cinema", look: "subtitles", ground: "dark", sign: "#0a1b3d", accent: "#ffc400" },
];

/** What the picture and its signs stand on. */
export const papers: Record<Ground, (sign: string) => string> = { light: () => "#eef3fc", dark: () => "#0a1430", sign: (sign) => sign };

/** A small sign beside a marker, in the colours of a tour. */
export function Sample({ look, ground, sign, accent }: Dress) {
  const flip = rtl();
  const { plate, line } = useMemo(() => {
    const side = look === "subtitles" ? "none" : flip ? "left" : "right";
    const { shape, line: inner } = outline(look, side, look === "subtitles" ? 62 : 50, look === "subtitles" ? 15 : 30, 15, 0.55);
    return { plate: shape, line: inner };
  }, [look, flip]);
  const isCard = look === "callout";
  const colour = isCard ? "#ffffff" : ground === "sign" ? ink(sign) : sign;
  const letters = isCard ? "#0a1b3d" : ground === "sign" ? sign : ink(sign);
  const isBelow = look === "subtitles";
  return (
    <svg viewBox="0 0 96 60" aria-hidden="true" className="sample">
      <rect width="96" height="60" fill={papers[ground](sign)} />
      <g transform={flip ? "translate(96 0) scale(-1 1)" : undefined}>
        {isBelow ? <rect x="12" y="7" width="72" height="46" rx="2" fill="#93a5cc" /> : null}
        {isCard ? <path d="M16 30H40" stroke={accent} strokeWidth="3" /> : null}
        <circle cx={isBelow ? 48 : 15} cy={isBelow ? 21 : 30} r="7.5" fill={accent} stroke="#ffffff" strokeWidth="2" />
      </g>
      <g transform={isBelow ? "translate(17 34)" : flip ? "translate(8 15)" : "translate(39 15)"}>
        <path d={plate} fill={colour} stroke={isCard || (ground === "dark" && isBelow) ? "#93a5cc" : "none"} />
        {line ? <path d={line} fill="none" stroke={letters} strokeWidth="1.2" /> : null}
        {isCard ? <path d="M0 1H50" stroke={accent} strokeWidth="3" /> : null}
        {isBelow ? <path d="M14 7.5H48" stroke={letters} strokeWidth="3" strokeLinecap="round" /> : <path d={flip ? "M42 11H18M42 19H26" : "M9 11H34M9 19H26"} stroke={letters} strokeWidth="3.4" strokeLinecap="round" />}
      </g>
    </svg>
  );
}

const markers = [
  { colour: "#ffc400", name: "Yellow" },
  { colour: "#ff6a3d", name: "Orange" },
  { colour: "#d92b1c", name: "Red" },
  { colour: "#17a673", name: "Green" },
  { colour: "#0a1b3d", name: "Night blue" },
];
const plates = [
  { colour: "#0b4fc4", name: "Motorway blue" },
  { colour: "#0b7a4b", name: "Green" },
  { colour: "#ffd21f", name: "Yellow" },
  { colour: "#7a3b16", name: "Brown" },
  { colour: "#0a1b3d", name: "Night blue" },
];

export function LookPanel({ tour }: { tour: Tour }) {
  const { trail } = tour;
  const dress: Dress = { look: trail.look, ground: trail.ground, sign: trail.sign, accent: trail.accent };
  const names: Record<Look, string> = { signpost: t("Signpost"), callout: t("Card"), bubble: t("Speech bubble"), subtitles: t("Subtitles") };
  const groundNames: Record<Ground, string> = { light: t("Light"), sign: t("Colour of the signs"), dark: t("Dark") };
  const frameNames: Record<Frame, string> = { Browser: t("Browser"), Phone: t("Phone"), None: t("None") };
  const isWorn = (theme: Dress) => theme.look === dress.look && theme.ground === dress.ground && theme.sign === dress.sign && theme.accent === dress.accent;
  return (
    <div className="panel-parts">
      <fieldset className="themes part">
        <legend>{t("Themes")}</legend>
        {themes.map(({ name, ...theme }) => (
          <label key={name}>
            <input type="radio" name="theme" checked={isWorn(theme)} onChange={() => tour.look(theme)} />
            <Sample {...theme} />
            <span>{t(name)}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="themes shapes part">
        <legend>{t("Signs")}</legend>
        {looks.map((look) => (
          <label key={look}>
            <input type="radio" name="look" checked={trail.look === look} onChange={() => tour.look({ look })} />
            <Sample {...dress} look={look} />
            <span>{names[look]}</span>
          </label>
        ))}
      </fieldset>
      <div className="part">
        <Colour label={t("Colour of the markers")} value={trail.accent} swatches={markers} onChange={(accent) => tour.look({ accent }, "accent")} />
        {trail.look === "callout" && trail.ground !== "sign" ? null : <Colour label={t("Colour of the signs")} value={trail.sign} swatches={plates} onChange={(sign) => tour.look({ sign }, "sign")} />}
        <Choice even legend={t("Background")} name="ground" value={trail.ground} options={grounds.map((value) => ({ value, label: groundNames[value] }))} onChange={(ground) => tour.look({ ground })} />
        <Choice even legend={t("Frame")} name="frame" value={trail.frame} options={frames.map((value) => ({ value, label: frameNames[value] }))} onChange={(frame) => tour.look({ frame })} />
      </div>
      <div className="part">
        <Range label={t("How close the picture comes")} unit="×" min={1} max={2.5} step={0.05} value={trail.zoom} onChange={(zoom) => tour.look({ zoom: Math.round(zoom * 100) / 100 }, "zoom")} />
        <Range label={t("Darken everything else")} unit="%" min={0} max={80} step={5} value={Math.round(trail.dim * 100)} onChange={(dim) => tour.look({ dim: dim / 100 }, "dim")} />
        <Toggle label={t("Moving pointer")} note={t("A mouse pointer travels to the marker and presses it.")} checked={trail.pointer} onChange={(pointer) => tour.look({ pointer })} />
        <Toggle label={t("Route above the picture")} note={t("People see how far they are and can jump to any stop.")} checked={trail.line} onChange={(line) => tour.look({ line })} />
      </div>
      <div className="part">
        <Range label={t("Seconds at each stop")} unit="s" min={2} max={15} value={trail.delay} note={t("When the tour plays by itself, and in the video. Stops with more text stay longer.")} onChange={(delay) => tour.look({ delay: Math.round(delay) }, "delay")} />
        <Toggle label={t("Road sign letters in the file")} note={t("The tour looks the same everywhere. Without them each device uses its own letters, and the file is smaller.")} checked={trail.letters} onChange={(letters) => tour.look({ letters })} />
      </div>
    </div>
  );
}
