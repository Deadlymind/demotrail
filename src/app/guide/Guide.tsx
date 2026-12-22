"use client";
import { Check, X } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { t } from "@/i18n";
import { Keys } from "@/kit";
import { clinicTrail } from "@/samples/clinic";
import { thirstyPictures, thirstyTrail } from "@/samples/thirsty";
import { Plate } from "@/ui/Plate";
import { RouteMap } from "@/ui/RouteMap";
import { useLocale } from "@/use-locale";
import { Sample, themes } from "@/workspace/LookPanel";
import { Walk } from "./Walk";

function Step({ title, children, picture }: { title: string; children: ReactNode; picture?: ReactNode }) {
  return (
    <li>
      <div className="step-words">
        <h2>{title}</h2>
        {children}
      </div>
      {picture ? <div className="step-picture">{picture}</div> : null}
    </li>
  );
}

/** One marker, two ways to say it. */
function Compare() {
  return (
    <div className="compare">
      <div>
        <Plate deep={22}>
          <p>
            <b>{t("Use the button on the right side of the page to open the section in which plants are watered")}</b>
          </p>
        </Plate>
        <p className="verdict" data-good="false">
          <X size={20} strokeWidth={3} aria-hidden="true" />
          {t("Nobody reads this while driving")}
        </p>
      </div>
      <div>
        <Plate deep={22}>
          <p>
            <b>{t("Water it")}</b>
            <br />
            {t("The basil stands up again within the hour.")}
          </p>
        </Plate>
        <p className="verdict" data-good="true">
          <Check size={20} strokeWidth={3} aria-hidden="true" />
          {t("What to do, and what happens then")}
        </p>
      </div>
    </div>
  );
}

const small = { column: 106, lane: 88, slim: 30, plateW: 70, plateH: 46, edge: 20, apart: 10, round: 12 };

export function Guide() {
  const lang = useLocale();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the samples speak the language of the page
  const { shots, clinic } = useMemo(() => ({ shots: thirstyTrail().screens.slice(0, 4), clinic: clinicTrail().screens.map((screen) => ({ ...screen, title: "" })) }), [lang]);
  const keys: [string, string][] = [
    ["n", t("Add a marker")],
    ["arrowright", t("Move the chosen marker or cover")],
    ["delete", t("Remove it")],
    ["mod+d", t("Duplicate screen")],
    ["3", t("Show the map")],
    ["space", t("Play the tour")],
    ["mod+s", t("Download the HTML file")],
    ["mod+z", t("Undo")],
  ];
  return (
    <div className="page words guide">
      <header>
        <h1>{t("Seven stops to a good tour")}</h1>
        <p className="lead">{t("Most of the work happens before the first marker: choosing what to leave out. This is a good order to go in.")}</p>
      </header>
      <ol className="steps">
        <Step
          title={t("Take the pictures in one go")}
          picture={
            <div className="shots">
              {shots.map((shot) => (
                // biome-ignore lint/performance/noImgElement: drawn in code, there is nothing to optimise
                <img key={shot.id} src={shot.src} alt="" width={1200} height={750} />
              ))}
            </div>
          }
        >
          <p>{t("Keep the window the same size for all of them, close what does not belong there, and fill the product with believable names. “Test 123” makes every product look unfinished.")}</p>
          <p>{t("Name the files 1, 2, 3 and choose them all together. They arrive in that order, and dragging in the line of stops changes it.")}</p>
        </Step>
        <Step title={t("One marker, one sentence")} picture={<Compare />}>
          <p>{t("Click in the picture where people should look, then write the sign. The title says what to do, the text says what happens then. If you need a third sentence, you probably need another stop.")}</p>
        </Step>
        <Step
          title={t("Cover what is private")}
          picture={
            <div className="covered" data-picture="">
              {/* biome-ignore lint/performance/noImgElement: drawn in code, there is nothing to optimise */}
              <img src={thirstyPictures.sitter()} alt={t("A page of the sample app with its phone number covered")} width={1200} height={750} />
              <i />
              <i />
            </div>
          }
        >
          <p>{t("Switch to Covers and drag over names, addresses, prices and keys. In the finished tour the cover is part of the picture. The original stays in your project.")}</p>
          <p>{t("The bar is the safest kind. Blur and pixels look friendlier, but someone who knows what to expect can sometimes guess a short number behind them.")}</p>
        </Step>
        <Step title={t("Let the road fork")} picture={<RouteMap stops={clinic} label={t("Map of the sample tour")} sizes={small} className="step-map" />}>
          <p>{t("Two markers on one picture are a choice. Give each of them words and say where it leads. The first marker is the main way: the Next button, playing by itself and the video follow it.")}</p>
          <p>{t("The map shows every road at once. It also tells you when a stop has no way in, or when visitors would go in circles.")}</p>
        </Step>
        <Step
          title={t("Dress it")}
          picture={
            <ul className="wardrobe">
              {themes.map(({ name, ...theme }) => (
                <li key={name}>
                  <Sample {...theme} />
                  <span>{t(name)}</span>
                </li>
              ))}
            </ul>
          }
        >
          <p>{t("Under Look you find eight themes, four kinds of signs and your own colours. Take a marker colour that does not occur in your product, so the eye finds it without searching.")}</p>
        </Step>
        <Step title={t("Walk it yourself")} picture={<Walk />}>
          <p>{t("Press Play and go through the tour as a visitor, once on the large screen and once as on a phone. On a phone the picture moves close to the marker, so small letters stay readable.")}</p>
          <p>{t("If you present live, write notes for yourself at each stop. They appear beside the tour or in a second window, together with a clock. Any clicker for slides moves the tour on.")}</p>
        </Step>
        <Step title={t("Send it on its way")}>
          <p>{t("Download makes one HTML file that works without internet and without us. Put it on your web space and copy the embed code, make a video for a talk, or take a single stop as a picture for the manual.")}</p>
          <p>{t("Save the project as well when you want to go on working on another device.")}</p>
          <a className="button main" href="/editor/">
            {t("Open the editor")}
          </a>
        </Step>
      </ol>
      <section className="keys" aria-labelledby="keys-title">
        <h2 id="keys-title">{t("With the keyboard")}</h2>
        <dl>
          {keys.map(([combination, does]) => (
            <div key={combination}>
              <dt>{combination === "arrowright" ? <ArrowKeys /> : <Keys combination={combination} />}</dt>
              <dd>{does}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

function ArrowKeys() {
  return (
    <>
      {["arrowleft", "arrowup", "arrowdown", "arrowright"].map((key) => (
        <Keys key={key} combination={key} />
      ))}
    </>
  );
}
