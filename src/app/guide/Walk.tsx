"use client";
import { useEffect, useRef } from "react";
import { toShow } from "@/engine/pictures";
import type { Player } from "@/engine/player";
import { playerCss } from "@/engine/player-css";
import { player } from "@/engine/run";
import { rtl } from "@/i18n";
import { clinicTrail } from "@/samples/clinic";
import { useLocale } from "@/use-locale";
import { playerWords } from "@/words";

/** The clinic tour running on a phone. */
export function Walk() {
  const lang = useLocale();
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let run: Player | null = null;
    void toShow({ ...clinicTrail(), line: false, frame: "None" }, lang, rtl()).then((show) => {
      if (active && root.current) run = player(root.current, show, playerWords());
    });
    return () => {
      active = false;
      run?.destroy();
    };
  }, [lang]);
  return (
    <div className="walk" data-preview="">
      <style href="dt-player" precedence="default">
        {playerCss}
      </style>
      <div ref={root} />
    </div>
  );
}
