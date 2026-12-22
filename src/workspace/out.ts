import { toShow } from "@/engine/pictures";
import type { Show } from "@/engine/player";
import type { Trail } from "@/engine/trail";
import { caption } from "@/engine/ways";
import { rtl, t } from "@/i18n";
import { playerWords } from "@/words";

// A tour on its way out. The code that packs files is only loaded when somebody asks for one.

export const tourName = (trail: { title: string }): string => trail.title.trim() || t("My tour");

/** The tour as visitors get it: with its covers on and without the notes. */
export const finished = async (trail: Trail, lang: string): Promise<Show> => ({ ...(await toShow(trail, lang, rtl())), title: tourName(trail) });

/** The one HTML file. */
export async function pageFile(show: Show, letters: boolean): Promise<Blob> {
  const [{ pageOf }, { packLetters }] = await Promise.all([import("@/engine/page"), import("@/engine/fonts")]);
  const words = playerWords();
  const text = [show.title, ...show.stops.flatMap((stop) => [stop.title, stop.note, ...stop.spots.map((spot) => spot.label)]), ...Object.values(words), "0123456789"].join(" ");
  return new Blob([pageOf(show, words, letters ? await packLetters(text) : "")], { type: "text/html" });
}

export async function filmOf(show: Show, width: number, height: number) {
  const [{ makeFilm }, { pageFont }] = await Promise.all([import("@/engine/film"), import("@/engine/fonts")]);
  return makeFilm(show, { width, height, font: pageFont(), says: playerWords() });
}

/** What is in a still picture: the whole screen with its sign, the part a visitor sees up close, or the covered screenshot and nothing else. */
export type Cut = "whole" | "close" | "plain";
export async function stillOf(show: Show, at: number, cut: Cut): Promise<HTMLCanvasElement> {
  const stop = show.stops[at];
  const board = document.createElement("canvas");
  const scale = Math.min(1, 1920 / stop.w);
  const [w, h] = [Math.round(stop.w * scale), Math.round(stop.h * scale)];
  if (cut === "plain") {
    const { loadImage } = await import("@/engine/pictures");
    board.width = w;
    board.height = h;
    board.getContext("2d")?.drawImage(await loadImage(stop.src), 0, 0, w, h);
    return board;
  }
  // Away from the other stops, a choice without words of its own still says where it leads.
  const several = stop.spots.length > 1;
  const spots = stop.spots.map((spot) => (several ? { ...spot, label: caption(show.stops, at, spot, playerWords()) } : spot));
  const zoom = cut === "whole" ? 1 : (stop.zoom ?? show.zoom);
  const alone = { ...show, line: false, pointer: false, zoom, stops: [{ ...stop, zoom, spots }] };
  const isTall = stop.h > stop.w;
  board.width = isTall ? 1200 : 1920;
  board.height = isTall ? Math.round(Math.min(2.1, Math.max(1.3, stop.h / stop.w + 0.35)) * 1200) : Math.round(Math.max(0.56, Math.min(0.8, stop.h / stop.w + 0.04)) * 1920);
  const film = await filmOf(alone, board.width, board.height);
  const pen = board.getContext("2d");
  if (pen) film.draw(pen, film.stops[0].to - 600);
  return board;
}
