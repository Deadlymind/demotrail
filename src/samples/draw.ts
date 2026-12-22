import { rtl } from "@/i18n";

// A small box of coloured pencils for the made-up apps in the sample tours.
// Everything is drawn in code, so the pictures speak the visitor's language.

export const green = { night: "#12392a", deep: "#1d5a3d", leaf: "#3f9a5c", light: "#8fcb8a", wash: "#e3f2dc", paper: "#f6fbf2" };
export const pots = { coral: "#f0785a", lilac: "#b197ea", sky: "#6fbbe6", sand: "#e8b878", rose: "#f0a3b4" };

const round = (value: number) => Math.round(value * 10) / 10;

const wide = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/g;
/** How wide a text is set in Arial, about. Pictures cannot measure. */
export function widthOf(text: string, size: number, weight = 400): number {
  const full = (text.match(wide) ?? []).length;
  const capitals = (text.match(/\p{Lu}/gu) ?? []).length;
  return size * (full * 1.02 + capitals * 0.7 + (text.length - full - capitals) * (weight > 500 ? 0.56 : 0.515));
}

const escape = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
type Setting = { size?: number; weight?: number; fill?: string; anchor?: "start" | "middle" | "end"; most?: number };

/**
 * One line of text that gets smaller rather than wider than `most`. In a
 * language that is written from the right the whole picture is mirrored, so
 * each text is turned back to be read.
 */
export function line(x: number, y: number, text: string, { size = 20, weight = 400, fill = green.night, anchor = "start", most = 9999 }: Setting = {}): string {
  const fitted = Math.min(size, (size * most) / widthOf(text, size, weight));
  const flip = rtl();
  const side = flip ? { start: "end", middle: "middle", end: "start" }[anchor] : anchor;
  return `<text ${flip ? `transform="translate(${round(x)} ${round(y)}) scale(-1 1)"` : `x="${round(x)}" y="${round(y)}"`} font-size="${round(fitted)}" font-weight="${weight}" fill="${fill}" text-anchor="${side}">${escape(text)}</text>`;
}

/** Several lines, broken where they fit. Returns how many there are, too. */
export function lines(x: number, y: number, text: string, most: number, { size = 20, leading = 1.35, ...rest }: Setting & { leading?: number } = {}): string {
  const words = text.match(wide) && !text.includes(" ") ? [...text] : text.split(" ");
  const glue = words.length > 1 && text.includes(" ") ? " " : "";
  const rows: string[] = [];
  for (const word of words) {
    const last = rows[rows.length - 1];
    if (last !== undefined && widthOf(last + glue + word, size, rest.weight) <= most) rows[rows.length - 1] = last + glue + word;
    else rows.push(word);
  }
  return rows.map((row, index) => line(x, y + index * size * leading, row, { size, most, ...rest })).join("");
}

export const box = (x: number, y: number, w: number, h: number, r: number, fill: string, more = "") => `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}" fill="${fill}" ${more}/>`;
export const dot = (x: number, y: number, r: number, fill: string, more = "") => `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${fill}" ${more}/>`;
export const stroke = (path: string, colour: string, width: number, more = "") => `<path d="${path}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const at = (x: number, y: number, scale: number, content: string, turn = 0) => `<g transform="translate(${round(x)} ${round(y)}) scale(${scale})${turn ? ` rotate(${turn})` : ""}">${content}</g>`;

/** A button of the made-up app. */
export function button(x: number, y: number, w: number, h: number, text: string, fill = green.deep, ink = "#ffffff"): string {
  return box(x, y, w, h, h / 2, fill) + line(x + w / 2, y + h / 2 + h * 0.125, text, { size: h * 0.36, weight: 700, fill: ink, anchor: "middle", most: w - h * 0.8 });
}

export const drop = (x: number, y: number, size: number, fill = "#3aa0dc") => at(x, y, size / 20, `<path d="M0-13C6-4 9 0 9 5A9 9 0 0 1-9 5C-9 0-6-4 0-13Z" fill="${fill}"/><path d="M-4 6a4.5 4.5 0 0 0 3.5 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`);

const leaf = (x: number, y: number, length: number, width: number, turn: number, fill: string, vein = "") =>
  `<g transform="translate(${round(x)} ${round(y)}) rotate(${round(turn)})"><path d="M0 0C${round(length * 0.2)} ${round(-width)} ${round(length * 0.75)} ${round(-width * 0.85)} ${round(length)} 0C${round(length * 0.75)} ${round(width * 0.85)} ${round(length * 0.2)} ${round(width)} 0 0Z" fill="${fill}"/>${vein ? `<path d="M${round(length * 0.1)} 0H${round(length * 0.82)}" stroke="${vein}" stroke-width="${round(Math.max(1.5, width * 0.09))}" stroke-linecap="round" opacity=".55"/>` : ""}</g>`;

type Pot = keyof typeof pots;
/** A pot that stands on 0, 0 and is 100 wide. */
function pot(colour: Pot, height = 84): string {
  const fill = pots[colour];
  return `<ellipse cx="0" cy="0" rx="50" ry="6" fill="${green.night}" opacity=".14"/><path d="M-44 ${-height + 14}H44L35 -4Q34 0 30 0H-30Q-34 0-35 -4Z" fill="${fill}"/><path d="M20 ${-height + 14}H44L35 -4Q34 0 30 0H14Z" fill="${green.night}" opacity=".1"/>${box(-50, -height, 100, 20, 6, fill)}${box(-50, -height + 14, 100, 6, 3, green.night, 'opacity=".12"')}`;
}

/** A bunch of stems with a pair of leaves every so often. `droop` goes from 0 (fresh) to 1 (sorry). */
export function basil(colour: Pot = "coral", droop = 0, ill = false): string {
  const fresh = ill ? ["#c9b83f", "#ddcf62", "#b5a02e"] : droop > 0.5 ? ["#7fa24e", "#97b563", "#6b9145"] : ["#3f9a5c", "#57b06f", "#2f8650"];
  const stems = [
    { x: -14, tip: [-62, -196], bend: -10 },
    { x: 14, tip: [64, -190], bend: 14 },
    { x: 0, tip: [2, -232], bend: 2 },
  ];
  let art = "";
  for (const [index, stem] of stems.entries()) {
    const way = Math.sign(stem.tip[0] - 1) || 1;
    const tipX = stem.tip[0] + way * droop * (index === 2 ? 66 : 34);
    const tipY = stem.tip[1] + droop * (index === 2 ? 74 : 92);
    const middle = [stem.x + stem.bend * (1 - droop), -84 + (stem.tip[1] + 84) * (0.72 + droop * 0.42)];
    const point = (part: number) => [(1 - part) ** 2 * stem.x + 2 * (1 - part) * part * middle[0] + part * part * tipX, (1 - part) ** 2 * -84 + 2 * (1 - part) * part * middle[1] + part * part * tipY];
    art += stroke(`M${stem.x} -78Q${round(middle[0])} ${round(middle[1])} ${round(tipX)} ${round(tipY)}`, "#3b7d48", 6);
    for (const [step, part] of [0.34, 0.56, 0.78, 0.97].entries()) {
      const [px, py] = point(part);
      const long = [52, 58, 52, 40][step];
      for (const side of [-1, 1]) {
        const up = side < 0 ? -158 + step * 12 : -22 - step * 12;
        const down = side < 0 ? 112 - step * 4 : 68 + step * 4;
        const turn = side < 0 ? up + (down - 360 - up) * droop * 0.86 : up + (down - up) * droop * 0.86;
        art += leaf(px, py, long, long * 0.44, turn, fresh[(step + index + (side > 0 ? 1 : 0)) % 3], "#1d5a3d");
      }
    }
  }
  return art + pot(colour);
}

export function aloe(colour: Pot = "sky"): string {
  const blades = [-64, -40, -18, 4, 26, 48, 68];
  const back = blades.map((turn, index) => leaf(turn * 0.35, -74, [104, 136, 158, 170, 156, 132, 100][index], 13, turn - 90, index % 2 ? "#6db88a" : "#4d9f76")).join("");
  const front = [-50, -10, 34].map((turn) => leaf(turn * 0.3, -72, 104, 14, turn - 90, "#8acba0")).join("");
  return back + front + pot(colour, 78);
}

export function rosemary(colour: Pot = "lilac"): string {
  let art = "";
  for (const [x, high, lean] of [
    [-24, 176, -16],
    [-8, 214, -5],
    [10, 196, 8],
    [26, 162, 20],
  ]) {
    art += stroke(`M${x} -76Q${x + lean * 0.3} ${-high * 0.6} ${x + lean} ${-high}`, "#5b7f5a", 4);
    for (let part = 0.2; part <= 1; part += 0.09) {
      const [px, py] = [x + lean * part * part, -76 - (high - 76) * part];
      for (const side of [-1, 1]) art += stroke(`M${round(px)} ${round(py)}l${side * 15} ${-11}`, part > 0.7 ? "#7fb78f" : "#4f9270", 5);
    }
  }
  return art + pot(colour, 80);
}

export function ivy(colour: Pot = "sand"): string {
  const vines = ["M-20-74C-60-120-84-40-78 30", "M20-74C70-128 92-50 80 52", "M0-78C-6-150 40-150 44-120", "M-8-78C-20-140-56-140-50-112"];
  const heart = (x: number, y: number, size: number, turn: number, fill: string) => at(x, y, size / 20, `<path d="M0 14C-16 4-20-10-10-15C-4-17 0-12 0-8C0-12 4-17 10-15C20-10 16 4 0 14Z" fill="${fill}"/>`, turn);
  const leaves: [number, number, number, number, string][] = [
    [-62, -78, 22, 20, "#3f9a5c"],
    [-80, -44, 24, -10, "#57b06f"],
    [-76, -8, 22, 14, "#2f8650"],
    [-80, 30, 18, 0, "#57b06f"],
    [64, -88, 24, -20, "#2f8650"],
    [86, -50, 24, 10, "#3f9a5c"],
    [82, -10, 22, -12, "#57b06f"],
    [88, 24, 20, 12, "#3f9a5c"],
    [80, 54, 16, 0, "#57b06f"],
    [6, -124, 28, -8, "#57b06f"],
    [40, -120, 24, 14, "#3f9a5c"],
    [-24, -122, 24, 10, "#3f9a5c"],
    [-50, -110, 22, -12, "#57b06f"],
    [18, -98, 26, 6, "#2f8650"],
    [-14, -96, 24, -14, "#3f9a5c"],
  ];
  return vines.map((path) => stroke(path, "#3b7d48", 4)).join("") + pot(colour, 80) + leaves.map((one) => heart(...one)).join("");
}

/** The one with holes in its leaves. */
export function monstera(colour: Pot = "rose", marks = ""): string {
  const big = (x: number, y: number, size: number, turn: number, fill: string) =>
    at(x, y, size / 100, `<path d="M0 50C-20 46-46 26-50-6C-52-34-26-56 0-62C26-56 52-34 50-6C46 26 20 46 0 50Z" fill="${fill}"/><path d="M-54-10L-24 0L-54 6ZM-50 16L-20 18L-42 32ZM54-10L24 0L54 6ZM50 16L20 18L42 32ZM-46-38L-20-20L-54-24ZM46-38L20-20L54-24Z" fill="var(--paper,#e3f2dc)"/><path d="M0 46V-44" stroke="#1d5a3d" stroke-width="4" stroke-linecap="round" opacity=".5"/>${marks}`, turn);
  return stroke("M0-74Q-10-140-62-160M0-74Q14-150 58-178M0-74Q0-140-4-214M0-74Q-30-100-84-92M0-74Q36-104 82-100", "#3b7d48", 6) + big(-62, -168, 78, -30, "#3f9a5c") + big(62, -186, 84, 28, "#2f8650") + big(-4, -232, 92, -4, "#57b06f") + big(-90, -92, 58, -70, "#57b06f") + big(90, -100, 60, 66, "#3f9a5c") + pot(colour);
}

export const wateringCan = (colour = "#6fbbe6") =>
  `<path d="M-46-62H40L46 0H-52Z" fill="${colour}"/><path d="M12-62H40L46 0H20Z" fill="${green.night}" opacity=".1"/><path d="M42-22L96-78L104-70L46-4Z" fill="${colour}"/><path d="M80-96L122-54L108-52L78-82Z" fill="${colour}"/>${stroke("M-40-62C-44-104 26-108 30-62", colour, 10)}${stroke("M-48-46C-90-44-88-6-52-6", colour, 11)}`;

/** Puts a drawing into a picture that a tour can carry. */
export function picture(w: number, h: number, ground: string, drawing: string): string {
  const content = rtl() ? `<g transform="translate(${w} 0) scale(-1 1)">${drawing}</g>` : drawing;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, 'Noto Sans', sans-serif" style="--paper:${ground}"><rect width="${w}" height="${h}" fill="${ground}"/>${content}</svg>`;
  let binary = "";
  for (const byte of new TextEncoder().encode(svg)) binary += String.fromCharCode(byte);
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}
