import { rtl, t } from "@/i18n";
import { fresh, type Spot, type Trail } from "@/engine/trail";
import { aloe, at, basil, box, button, dot, drop, green, ivy, lines, line, monstera, picture, rosemary, stroke } from "./draw";

// "The plant clinic", a made-up phone app. What a visitor sees next depends on
// what they click, so this tour has forks, short cuts and a way back.

const [W, H] = [600, 1160];
const sky = "#d6eaf8";
const warm = "#fbe3da";
const lilac = "#e8e0fa";

function screen(ground: string, title: string, art: string, below: string): string {
  const cross = `${box(40, 44, 46, 46, 12, "#e0563b")}${stroke("M63 55v24M51 67h24", "#ffffff", 7)}`;
  return picture(W, H, green.paper, `${box(0, 0, W, 700, 0, ground)}${cross}${line(102, 77, t("Plant clinic"), { size: 27, weight: 700, most: 400 })}${lines(40, 176, title, 520, { size: 50, weight: 700, leading: 1.12 })}<path d="M0 640H600V700H0Z" fill="${green.night}" opacity=".1"/>${art}${below}`);
}
const answers = (list: readonly string[], from = 760) => list.map((text, index) => button(40, from + index * 118, 520, 92, text, index ? green.wash : green.deep, index ? green.night : "#ffffff")).join("");
const advice = (y: number, text: string) => lines(40, y, text, 520, { size: 30, leading: 1.36 });

const bugs = (list: readonly [number, number][]) => list.map(([x, y]) => `${dot(x, y, 13, "#e0563b")}${dot(x, y - 13, 7, green.night)}${stroke(`M${x - 13} ${y - 4}l-9-5M${x - 14} ${y + 4}l-10 3M${x + 13} ${y - 4}l9-5M${x + 14} ${y + 4}l10 3`, green.night, 3)}`).join("");
const spots = [[-20, -30, 7], [16, -8, 9], [-10, 14, 6], [22, -36, 5]].map(([x, y, r]) => dot(x, y, r, "#7a3b1f")).join("");

const draw = {
  reception: () => screen("#d9efd3", t("What is wrong with your plant?"), at(300, 672, 1.35, monstera("rose")) + `${box(356, 566, 84, 30, 8, "#ffffff", 'transform="rotate(-24 398 581)"')}`, answers([t("Yellow leaves"), t("Dry tips"), t("Spots")])),
  yellow: () => screen("#fdf0c4", t("Do you water it every day?"), at(300, 672, 1.7, basil("coral", 0.35, true)), answers([t("Yes, twice")])),
  drowned: () => screen(sky, t("That is too much love."), `<ellipse cx="300" cy="676" rx="230" ry="26" fill="#6fbbe6"/>${at(300, 668, 1.7, basil("coral", 0.8, true))}${drop(96, 420, 26)}${drop(500, 380, 32)}${drop(544, 500, 20)}`, advice(780, t("No water for ten days. It will forgive you.")) + button(40, 940, 520, 92, t("I promise"))),
  dry: () => screen(warm, t("Is there a radiator next to it?"), `${box(330, 420, 230, 240, 12, "#ffffff")}${[0, 1, 2, 3, 4].map((index) => box(346 + index * 42, 436, 28, 208, 12, "#f3cfc3")).join("")}${stroke("M390 392q-14-22 0-44t0-44M450 392q-14-22 0-44t0-44M510 392q-14-22 0-44t0-44", "#f0785a", 7)}${at(180, 672, 1.15, aloe("sky"))}`, answers([t("Right next to it")])),
  window: () => screen(sky, t("Carry it to the window."), `${box(120, 300, 360, 340, 6, "#ffffff")}${box(134, 314, 158, 312, 0, "#9fd2ee")}${box(308, 314, 158, 312, 0, "#9fd2ee")}${dot(400, 386, 36, "#ffd873")}${at(300, 672, 1.15, aloe("sky"))}`, advice(780, t("Light is good. Hot air is not.")) + answers([t("Done"), t("The tips are still dry")], 880)),
  spots: () => screen(lilac, t("Look under the leaves."), `${at(270, 672, 1.35, monstera("rose", spots))}${dot(420, 470, 104, "#ffffff")}${dot(420, 470, 90, green.leaf)}${bugs([[396, 446], [448, 480], [404, 512]])}${stroke("M494 546L556 612", green.night, 22)}`, answers([t("Something is moving")])),
  shower: () => screen(sky, t("Give it a shower."), `${stroke("M300 250V310", "#8a9bb5", 14)}<path d="M214 350Q220 308 300 308T386 350Z" fill="#8a9bb5"/>${[[236, 390], [276, 420], [316, 392], [356, 424], [256, 470], [340, 480]].map(([x, y]) => drop(x, y, 15)).join("")}${at(300, 672, 0.9, monstera("rose"))}`, advice(780, t("Then keep it away from the others for a week.")) + button(40, 940, 520, 92, t("Done"))),
  recipe: () => screen("#fdf0c4", t("Your prescription"), `<g transform="rotate(-3 300 470)">${box(90, 270, 420, 380, 8, "#ffffff")}${line(130, 336, t("Once a week"), { size: 34, weight: 700, most: 340 })}${[0, 1, 2, 3, 4, 5, 6].map((index) => (index === 4 ? dot(146 + index * 51, 396, 22, "#3aa0dc") + drop(146 + index * 51, 395, 15, "#ffffff") : dot(146 + index * 51, 396, 20, "#e8eee3"))).join("")}${lines(130, 474, t("One glass of water, and a kind word."), 340, { size: 28 })}${stroke("M330 600c20-40 34-30 30-4s16 8 26-8s20 0 40-2", "#0b4fc4", 5)}</g>`, answers([t("Thank you, doctor"), t("The next one, please")])),
  well: () => screen("#d9efd3", t("Get well soon"), `${at(128, 672, 0.9, rosemary())}${at(478, 672, 0.9, ivy())}${at(300, 672, 1.4, monstera("rose"))}${[[300, 300], [196, 390], [408, 372]].map(([x, y]) => [0, 72, 144, 216, 288].map((turn) => `<ellipse cx="${x}" cy="${y - 19}" rx="12" ry="19" fill="#f0a3b4" transform="rotate(${turn} ${x} ${y})"/>`).join("") + dot(x, y, 10, "#ffd873")).join("")}`, advice(780, t("We will ask how it is doing on Friday."))),
};
export const clinicPictures = draw;

const spot = (x: number, y: number, label = "", target = ""): Spot => ({ x: rtl() ? 100 - Math.round((x / W) * 1000) / 10 : Math.round((x / W) * 1000) / 10, y: Math.round((y / H) * 1000) / 10, label, target });
const row = (index: number, from = 760) => from + index * 118 + 46;

export function clinicTrail(): Trail {
  const stop = (id: keyof typeof draw, title: string, note: string, spots: Spot[], talk = "") => ({ id, src: draw[id](), title, note, talk, zoom: null, spots, covers: [] });
  return {
    ...fresh,
    title: t("The plant clinic"),
    frame: "Phone",
    zoom: 1,
    screens: [
      stop("reception", t("Reception"), t("Several markers make a fork, and everybody takes their own way."), [spot(80, row(0), t("Yellow leaves"), "yellow"), spot(80, row(1), t("Dry tips"), "dry"), spot(80, row(2), t("Spots"), "spots")], t("Let the audience choose.")),
      stop("yellow", t("Yellow leaves"), t("The most common complaint."), [spot(300, row(0), "", "drowned")]),
      stop("drowned", t("Too much water"), "", [spot(300, 986, "", "recipe")]),
      stop("dry", t("Dry tips"), t("Something nearby is too warm."), [spot(300, row(0), "", "window")]),
      stop("window", t("A better place"), t("Two markers again. The second one is a change of plan."), [spot(80, row(0, 880), t("Done"), "recipe"), spot(80, row(1, 880), t("The tips are still dry"), "shower")]),
      stop("spots", t("Spots"), t("Not for the squeamish."), [spot(420, 470, "", "shower")]),
      stop("shower", t("Under the shower"), "", [spot(300, 986, "", "well")]),
      stop("recipe", t("Prescription"), t("One marker goes on, the other one leads back to reception."), [spot(80, row(0), t("Thank you, doctor"), "well"), spot(80, row(1), t("The next one, please"), "reception")]),
      stop("well", t("All better"), t("Every way ends here."), []),
    ],
  };
}
