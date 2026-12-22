import { rtl, t } from "@/i18n";
import { fresh, type Trail } from "@/engine/trail";
import { aloe, at, basil, box, button, dot, drop, green, ivy, line, lines, monstera, picture, pots, rosemary, stroke, wateringCan } from "./draw";

// "Thirsty", a made-up app that looks after house plants. The tour through it
// explains DemoTrail, and the tour on the home page is this one.

const [W, H] = [1200, 750];
const label = { size: 19, anchor: "middle", weight: 700 } as const;

function shell(active: number, content: string, ground: string = green.paper): string {
  const pages = [t("Today"), t("Plants"), t("Holidays")];
  const logo = at(62, 45, 0.62, `<path d="M0 26C-26 14-28-16-2-30C22-14 24 14 0 26Z" fill="${green.leaf}"/><path d="M0 26V-10" stroke="${green.paper}" stroke-width="4" stroke-linecap="round"/>`);
  const menu = pages.map((page, index) => (index === active ? box(818 + index * 122, 22, 118, 46, 23, green.wash) : "") + line(877 + index * 122, 52, page, { size: 20, weight: index === active ? 700 : 400, anchor: "middle", most: 98 })).join("");
  return picture(W, H, ground, `${box(0, 0, W, 90, 0, "#ffffff")}${logo}${line(90, 54, "Thirsty", { size: 28, weight: 700 })}${menu}${content}`);
}

const shelf = (y: number) => box(0, y, W, 20, 0, "#d8b68a") + box(0, y + 20, W, 10, 0, "#b9935f");
const tag = (x: number, y: number, name: string) => box(x - 66, y, 132, 38, 6, "#ffffff") + line(x, y + 26, name, { ...label, most: 116 });

function today(): string {
  const plants = [
    { x: 130, art: aloe(), name: t("Aloe vera") },
    { x: 350, art: ivy(), name: t("Ivy") },
    { x: 595, art: "", name: t("Basil") },
    { x: 840, art: rosemary(), name: t("Rosemary") },
    { x: 1060, art: monstera(), name: t("Monstera") },
  ];
  const wall = box(0, 90, W, 660, 0, green.wash);
  const sun = `<path d="M470 600L560 170H1000L1200 600Z" fill="#fff" opacity=".34"/>`;
  const row = plants.map((plant) => (plant.art ? at(plant.x, 600, 1.12, plant.art) : "") + tag(plant.x, 648, plant.name)).join("");
  const hero = `${dot(595, 470, 158, "#ffffff")}${at(595, 600, 1.3, basil("coral", 1))}${dot(716, 356, 46, "#3aa0dc")}${drop(716, 354, 33, "#ffffff")}`;
  return shell(0, `${wall}${sun}${line(600, 186, t("Good morning"), { size: 58, weight: 700, anchor: "middle", most: 600 })}${line(600, 236, t("Basil could use a drink."), { size: 26, anchor: "middle", most: 600 })}${shelf(600)}${hero}${row}`);
}

/** Water in the soil, from 0 to 1. */
function meter(y: number, full: number): string {
  const colour = full > 0.5 ? "#3aa0dc" : "#e0563b";
  return `${line(680, y, t("Water in the soil"), { size: 21, most: 380 })}${box(680, y + 18, 440, 26, 13, "#dfe9d8")}${box(680, y + 18, 440 * full, 26, 13, colour)}${[0.25, 0.5, 0.75].map((part) => box(680 + 440 * part - 1.5, y + 18, 3, 26, 0, "#ffffff")).join("")}`;
}

const portrait = (ground: string, art: string) => `${box(0, 90, 610, 660, 0, ground)}<path d="M0 650H610V750H0Z" fill="${green.night}" opacity=".1"/>${art}`;

function thirsty(): string {
  const art = `${at(305, 668, 1.85, basil("coral", 1))}${drop(500, 214, 26)}${drop(546, 268, 15)}`;
  return shell(1, `${portrait("#fbe3da", art)}${line(680, 226, t("Basil"), { size: 76, weight: 700, most: 440 })}${line(682, 278, t("Thirsty since Tuesday"), { size: 27, most: 440 })}${meter(366, 0.12)}${button(680, 500, 300, 84, t("Water it"))}`);
}

function better(): string {
  const splash = [[470, 196], [142, 250], [520, 330], [100, 372]].map(([x, y], index) => drop(x, y, index % 2 ? 14 : 20)).join("");
  const note = `${box(680, 470, 440, 96, 14, green.wash)}${dot(730, 518, 26, green.leaf)}${stroke("M718 518l9 9l16-18", "#ffffff", 6)}${line(774, 526, t("Next drink on Friday"), { size: 23, weight: 700, most: 326 })}`;
  return shell(1, `${portrait("#d9efd3", splash + at(305, 668, 1.85, basil("coral", 0)))}${line(680, 226, t("Much better"), { size: 76, weight: 700, most: 440 })}${meter(330, 0.94)}${note}${button(680, 606, 440, 84, t("Going away? Find a plant sitter"))}`);
}

const phone = "+44 20 7946 0318";

function sitter(): string {
  let days = "";
  for (let index = 0; index < 31; index += 1) {
    const [column, row] = [(index + 2) % 7, Math.floor((index + 2) / 7)];
    const away = index >= 12 && index <= 23;
    const [x, y] = [110 + column * 70, 330 + row * 72];
    if (away) days += box(x - 35, y - 29, 70, 58, index === 12 || index === 23 ? 29 : 0, "#fbd9cd") + (index === 12 ? box(x, y - 29, 35, 58, 0, "#fbd9cd") : index === 23 ? box(x - 35, y - 29, 35, 58, 0, "#fbd9cd") : "");
    days += line(x, y + 8, String(index + 1), { size: 23, weight: away ? 700 : 400, fill: away ? "#a53a20" : green.night, anchor: "middle" });
  }
  const nora = `${dot(742, 236, 62, pots.lilac)}<path d="M700 262C690 190 794 190 784 262C790 292 694 292 700 262Z" fill="#5a3325"/>${dot(742, 238, 32, "#f3c6a5")}<path d="M688 296C692 262 792 262 796 296A62 62 0 0 1 688 296Z" fill="${green.deep}"/><path d="M712 232C716 204 768 204 772 232C760 222 730 220 712 232Z" fill="#5a3325"/>${dot(731, 240, 3.5, "#3b2018")}${dot(753, 240, 3.5, "#3b2018")}${stroke("M732 252Q742 260 752 252", "#3b2018", 3)}`;
  return shell(
    2,
    `${lines(82, 190, t("You are away for 12 days"), 300, { size: 40, weight: 700, leading: 1.12 })}${days}${box(640, 130, 500, 560, 22, "#ffffff", `stroke="#cfe0c6" stroke-width="2"`)}${nora}${line(830, 230, "Nora", { size: 44, weight: 700 })}${line(830, 266, t("Plant sitter"), { size: 22, most: 280 })}${lines(684, 358, t("She waters all five on Mondays and Thursdays."), 420, { size: 23 })}${line(684, 446, t("Phone"), { size: 19, most: 400 })}${line(684, 484, phone, { size: 26, weight: 700 })}${line(684, 540, t("Key: under the third pot"), { size: 23, most: 420 })}${button(684, 588, 412, 78, t("Send her the plan"))}`,
  );
}

function holiday(): string {
  const view = `${box(150, 150, 900, 430, 10, "#bfe3f5")}${dot(840, 270, 62, "#ffd873")}<path d="M150 400C300 372 420 420 600 396S900 372 1050 404V580H150Z" fill="#5fb4df"/><path d="M150 470C340 440 520 500 720 466S960 450 1050 470V580H150Z" fill="#f3dcae"/>${stroke("M300 424q14-12 28 0t28 0M690 430q14-12 28 0t28 0", "#ffffff", 4, 'opacity=".8"')}<path d="M420 376L470 290V376ZM476 376V270L540 376Z" fill="#ffffff"/><path d="M404 384H556L532 408H430Z" fill="${pots.coral}"/>${box(593, 150, 14, 430, 0, "#ffffff")}${box(140, 140, 920, 16, 4, "#ffffff")}${box(140, 140, 16, 450, 4, "#ffffff")}${box(1044, 140, 16, 450, 4, "#ffffff")}`;
  const plants = at(250, 600, 0.92, aloe()) + at(430, 600, 0.9, basil("coral", 0)) + at(790, 600, 0.95, rosemary()) + at(960, 600, 0.95, ivy()) + at(618, 600, 1.05, wateringCan());
  return shell(2, `${box(0, 90, W, 660, 0, "#fdf3e4")}${view}${shelf(600)}${plants}${line(600, 676, t("Enjoy your holiday."), { size: 32, weight: 700, anchor: "middle", most: 600 })}${line(600, 718, t("Nora has the watering can."), { size: 25, anchor: "middle", most: 600 })}`);
}

export const thirstyCount = 5;
/** The pictures alone, for places that show the app without a tour. */
export const thirstyPictures = { size: { w: W, h: H }, today, thirsty, better, sitter, holiday };

const mirrored = <T extends { x: number }>(place: T, width = 0): T => (rtl() ? { ...place, x: Math.round((100 - place.x - width) * 10) / 10 } : place);
const cover = (x: number, y: number, w: number, h: number) => ({ ...mirrored({ x: (x / W) * 100, y: (y / H) * 100 }, (w / W) * 100), w: (w / W) * 100, h: (h / H) * 100, kind: "solid" as const });
const spot = (x: number, y: number, label = "", target = "") => ({ ...mirrored({ x: (x / W) * 100, y: (y / H) * 100 }), label, target });

export function thirstyTrail(): Trail {
  const stop = (id: string, src: string, title: string, note: string, spots: Trail["screens"][0]["spots"], talk = "", covers: Trail["screens"][0]["covers"] = [], zoom: number | null = null) => ({ id, src, title, note, talk, zoom, spots, covers });
  return {
    ...fresh,
    title: t("Follow the signs"),
    screens: [
      stop("today", today(), t("Follow the marker"), t("This is a tour of a made-up plant app. Click the marker and it takes you to the next picture."), [spot(604, 500)], t("Wait until somebody asks why the basil hangs its head."), [], 1),
      stop("thirsty", thirsty(), t("The pointer leads"), t("It travels from marker to marker and the picture comes closer, so nobody has to search."), [spot(830, 542)], t("Click it yourself. The change is worth seeing."), [], 1.5),
      stop("better", better(), t("One thing at a time"), t("Two short sentences are plenty. When the tour plays by itself, longer texts stay longer."), [spot(900, 648)]),
      stop("sitter", sitter(), t("Cover what is private"), t("Nora's phone number and the hiding place of the key were here. The cover becomes part of the picture, so nobody can take it off."), [spot(890, 627)], t("The key really is under the third pot. Do not say it out loud."), [cover(676, 456, 236, 38), cover(676, 514, 290, 38)], 1),
      stop("holiday", holiday(), t("That was the whole tour"), t("Five pictures, four markers and a sentence or two at each stop. Yours starts with your screenshots."), []),
    ],
  };
}
