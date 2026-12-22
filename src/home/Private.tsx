"use client";
import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { burn } from "@/engine/pictures";
import { type Cover, type CoverKind, coverKinds } from "@/engine/trail";
import { rtl, t } from "@/i18n";
import { thirstyPictures } from "@/samples/thirsty";
import { CoverBox } from "@/ui/CoverBox";
import { useLocale } from "@/use-locale";

/** Where the phone number stands in the picture, in percent. */
const number = { x: 57, y: 61.8, w: 17.5, h: 3 };
/** The cover waits right beside the number, just large enough for it. */
const resting = { x: 75.8, y: 60.5, w: 18.6, h: 5.4 };
/** The part that the magnifying glass shows. */
const lens = { x: 53.3, y: 55, w: 41.7, h: 19 };

export function Private() {
  const lang = useLocale();
  const flip = rtl();
  const turn = <T extends { x: number; w: number }>(place: T): T => (flip ? { ...place, x: 100 - place.x - place.w } : place);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words in the picture change with the language
  const src = useMemo(() => thirstyPictures.sitter(), [lang]);
  const [put, setPut] = useState<Cover | null>(null);
  const [kind, setKind] = useState<CoverKind>("solid");
  // Until somebody takes it, the cover waits beside the number, whichever way the picture is written.
  const cover = useMemo<Cover>(() => ({ ...(put ?? (flip ? { ...resting, x: 100 - resting.x - resting.w } : resting)), kind }), [put, flip, kind]);
  const [file, setFile] = useState("");

  // The glass shows the picture as it is written into a file, not a drawing of it.
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => void burn(src, [cover]).then((made) => active && setFile(made)), 90);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [src, cover]);

  const phone = turn(number);
  const across = Math.max(0, Math.min(cover.x + cover.w, phone.x + phone.w) - Math.max(cover.x, phone.x)) / phone.w;
  const down = Math.max(0, Math.min(cover.y + cover.h, phone.y + phone.h) - Math.max(cover.y, phone.y)) / phone.h;
  const hidden = across * down;
  const view = turn(lens);
  const names: Record<CoverKind, string> = { solid: t("Bar"), blur: t("Blur"), pixels: t("Pixels") };

  return (
    <section className="private" aria-labelledby="private-title">
      <div className="private-picture" data-picture="" data-preview="">
        {/* biome-ignore lint/performance/noImgElement: drawn in code, there is nothing to optimise */}
        <img src={src} alt={t("A page of the sample app with a phone number on it")} width={1200} height={750} draggable={false} />
        <CoverBox cover={cover} src={src} label={t("Cover. Move it with the arrow keys, or hold Shift to change its size.")} selected onChange={setPut} />
      </div>
      <div className="private-text">
        <h2 id="private-title">{t("Cover what is nobody's business")}</h2>
        <p>{t("Drag the cover over the phone number. It becomes part of the picture before the tour leaves your device, so there is nothing underneath for anyone to find.")}</p>
        <fieldset className="choice">
          <legend>{t("Kind of cover")}</legend>
          {coverKinds.map((one) => (
            <label key={one}>
              <input type="radio" name="home-cover" checked={one === kind} onChange={() => setKind(one)} />
              <span>{names[one]}</span>
            </label>
          ))}
        </fieldset>
        <figure className="glass">
          <div className="glass-view" style={{ backgroundImage: file ? `url(${file})` : undefined, "--x": view.x / (100 - view.w), "--y": view.y / (100 - view.h), "--zoom": 100 / view.w } as CSSProperties} />
          <figcaption aria-live="polite">{hidden > 0.98 ? t("This is what the file contains: no number.") : hidden > 0.02 ? t("This is what the file contains. Part of the number still shows.") : t("This is what the file contains. The number is still in it.")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
