"use client";
import { ImagePlus } from "lucide-react";
import { useEffect, useState } from "react";
import { readScreens } from "@/engine/pictures";
import { t } from "@/i18n";
import { toast, useIntake, writeKey } from "@/kit";
import { explain, leftOut } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { Fork } from "./Fork";
import { Hero } from "./Hero";
import { Places } from "./Places";
import { Private } from "./Private";
import type { Own } from "./tour";
import { incomingKey } from "@/workspace/store";
import "./home.css";

export function Home() {
  useLocale();
  const [own, setOwn] = useState<Own | null>(null);
  const [busy, setBusy] = useState(false);
  // Whoever comes back from the editor finds the page as it was left, and can choose again.
  useEffect(() => {
    const back = () => setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const { pick, field } = useIntake({
    accept: ".png,.jpg,.jpeg,.webp,.avif,.gif,.bmp",
    multiple: true,
    dropText: t("Drop your screenshots to make a tour of them"),
    enabled: !busy,
    onFiles: async (files) => {
      setBusy(true);
      try {
        await writeKey(incomingKey, await readScreens(files, leftOut));
        location.href = "/editor/";
      } catch (problem) {
        setBusy(false);
        toast.error(explain(problem));
      }
    },
  });
  return (
    <div className="home">
      {field}
      <Hero own={own} onOwn={setOwn} />
      <div className="route page">
        <Fork />
        <Private />
      </div>
      <Places own={own} />
      <section className="last page" aria-labelledby="last-title">
        <div>
          <h2 id="last-title">{t("Start with the screenshots you have")}</h2>
          <p>{t("Choose them, drop them on this page or paste one. They are sorted by name, and the first marker is one click away.")}</p>
        </div>
        <button type="button" className="button main" onClick={pick} disabled={busy}>
          <ImagePlus size={22} aria-hidden="true" />
          {busy ? t("Opening the editor") : t("Choose screenshots")}
        </button>
      </section>
    </div>
  );
}
