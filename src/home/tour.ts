import type { Show } from "@/engine/player";
import type { Trail } from "@/engine/trail";
import { t } from "@/i18n";
import { thirstyTrail } from "@/samples/thirsty";

/** The marker a visitor puts up at the last stop of the home page. */
export type Own = { x: number; y: number; text: string };
export const ownKey = "demotrail.marker";

/** The sample tour, dressed for the big blue sign, with a last stop to try out. */
export function homeTrail(): Trail {
  const trail = thirstyTrail();
  return {
    ...trail,
    ground: "sign",
    frame: "None",
    dim: 0.15,
    screens: trail.screens.map((screen, at) => (at === trail.screens.length - 1 ? { ...screen, title: t("Put up your own"), note: t("Click anywhere in this picture. The next stop is up to you."), zoom: 1 } : screen)),
  };
}

/** The same tour with the visitor's marker in it. */
export function withOwn(show: Show, own: Own | null): Show {
  if (!own) return show;
  const last = show.stops.length - 1;
  return { ...show, stops: show.stops.map((stop, at) => (at === last ? { ...stop, title: own.text || t("Your sign"), note: "", spots: [{ x: own.x, y: own.y, label: "", target: "" }] } : stop)) };
}

export function readOwn(): Own | null {
  try {
    const own: unknown = JSON.parse(sessionStorage.getItem(ownKey) ?? "null");
    sessionStorage.removeItem(ownKey);
    if (typeof own !== "object" || own === null) return null;
    const { x, y, text } = own as Partial<Own>;
    return typeof x === "number" && typeof y === "number" && typeof text === "string" ? { x, y, text: text.slice(0, 200) } : null;
  } catch {
    return null;
  }
}
