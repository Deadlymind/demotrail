import { loadImage } from "./pictures";
import type { PlayerWords, Show, Stop } from "./player";
import { arrange, between, depart, ink, isAlike, isLong, isNarrow, type Layout, moment, outline, pace, passage, runsRight, shadeOf, signRoom, travel, type View, wordsOf } from "./stage";
import { clamp } from "./trail";
import { ahead, caption } from "./ways";

// The tour as a film: the main way, drawn on a canvas with the geometry of the
// player. Nothing here records the screen, so a film is ready long before it
// would have been played.

export type Film = {
  width: number;
  height: number;
  seconds: number;
  /** When each stop comes in, in milliseconds, and whether anything moves. */
  stops: { at: number; from: number; to: number }[];
  draw: (pen: CanvasRenderingContext2D, time: number) => void;
};

/** The moments worth a picture: many while something moves, few while people read. */
export function frameTimes(film: Pick<Film, "seconds" | "stops">, rate = 60, still = 500): { time: number; key: boolean }[] {
  const times: { time: number; key: boolean }[] = [];
  for (const { from, to } of film.stops) {
    const moves = Math.min(passage + 60, to - from);
    const count = Math.ceil((moves / 1000) * rate);
    for (let index = 0; index < count; index += 1) times.push({ time: from + (index * 1000) / rate, key: index === 0 });
    for (let time = from + (count * 1000) / rate; time < to - pressing; time += still) times.push({ time, key: false });
    for (let time = to - pressing; time < to; time += 1000 / rate) times.push({ time, key: false });
  }
  return times;
}

/** How long the pointer presses the marker before the tour goes on. */
const pressing = 320;

type Row = { text: string; width: number };
type Words = { rows: Row[]; size: number; weight: number; leading: number };
type Scene = { stop: Stop; image: HTMLImageElement; layout: Layout; fit: number; title: Words; note: Words; /** Its sign reads from right to left. */ right: boolean; directions: { badge: string; words: Words; right: boolean; height: number }[]; from: number; to: number };

/** Breaks a text into lines. Scripts without spaces may break anywhere. */
export function wrap(text: string, most: number, measure: (text: string) => number): string[] {
  const rows: string[] = [];
  for (const paragraph of text.split("\n")) {
    let row = "";
    for (const part of paragraph.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]|[^\s\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]+|\s+/g) ?? []) {
      if (measure((row + part).trimEnd()) <= most || !row.trim()) row += part;
      else {
        rows.push(row.trim());
        row = part.trim() ? part : "";
      }
    }
    rows.push(row.trim());
  }
  while (rows.length > 1 && !rows[rows.length - 1]) rows.pop();
  return rows;
}

export type FilmOptions = { width: number; height: number; font: string; says: Pick<PlayerWords, "goTo" | "stop" | "arrived"> };

export async function makeFilm(show: Show, { width, height, font, says }: FilmOptions): Promise<Film> {
  const way = ahead(show.stops, 0);
  // A choice says where it leads. A single marker only speaks when it has words of its own.
  const captions = way.map((at) => show.stops[at].spots.map((spot, _, all) => (all.length > 1 ? caption(show.stops, at, spot, says) : spot.label)));
  const unit = Math.min(width / (width < height ? 440 : 900), height / 640);
  const family = `"${font}", system-ui, "Noto Sans", sans-serif`;
  const text = way.map((at, index) => `${show.stops[at].title}${show.stops[at].note}${captions[index].join("")}`).join("") + show.title;
  await Promise.all([400, 700, 900].map((weight) => document.fonts.load(`${weight} 20px "${font}"`, text).catch(() => [])));
  const images = await Promise.all(way.map((at) => loadImage(show.stops[at].src)));

  const board = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
  const setType = (pen: CanvasRenderingContext2D, weight: number, size: number) => {
    pen.font = `${weight} ${size}px ${family}`;
  };
  const words = (text: string, most: number, weight: number, size: number, leading: number): Words => {
    if (!text) return { rows: [], size, weight, leading };
    setType(board, weight, size);
    const measure = (part: string) => board.measureText(part).width;
    return { rows: wrap(text, most, measure).map((row) => ({ text: row, width: measure(row) })), size, weight, leading };
  };
  const tall = (block: Words) => block.rows.length * block.size * block.leading;

  // The line of stations across the top.
  const stationNames = show.line && width / way.length > 118 * unit;
  const stations = way.map((at) => {
    const block = words(stationNames ? show.stops[at].title : "", width / way.length - 14 * unit, 700, 15 * unit, 1.2);
    return { ...block, rows: block.rows.slice(0, 2) };
  });
  const lineH = show.line ? 16 * unit + 44 * unit + Math.max(0, ...stations.map(tall)) + 14 * unit : 14 * unit;
  const stageH = height - lineH - 16 * unit;

  const pad = show.look === "callout" ? { x: 20 * unit, top: 27 * unit, bottom: 16 * unit } : show.look === "subtitles" ? { x: 24 * unit, top: 12 * unit, bottom: 13 * unit } : { x: 22 * unit, top: 19 * unit, bottom: 18 * unit };
  const type = show.look === "subtitles" ? { title: 19, note: 19, weight: 800, gap: 2 } : show.look === "bubble" ? { title: 20, note: 16, weight: 800, gap: 8 } : { title: 23, note: 16, weight: 900, gap: 8 };

  let clock = 0;
  const speaks = way.some((at, index) => show.stops[at].title || show.stops[at].note || captions[index].some(Boolean));
  const scenes = way.map((at, index): Scene => {
    const stop = show.stops[at];
    const plan = { width, height: stageH, stop, look: show.look, frame: show.frame, zoom: stop.zoom ?? show.zoom, signW: 0, signH: 0, right: show.right, words: speaks, unit };
    const isBelow = isNarrow(plan);
    if (isBelow) plan.width -= 24 * unit;
    const room = isBelow ? width : signRoom(plan);
    const most = room - 2 * pad.x;
    const title = words(stop.title, most, type.weight, type.title * unit, 1.12);
    const note = words(stop.note, most, 400, type.note * unit, 1.4);
    const several = stop.spots.length > 1;
    const directions = captions[index].flatMap((line, pin) => {
      if (!line) return [];
      const label = words(line, most - 45 * unit, 700, 16 * unit, 1.2);
      return [{ badge: several ? new Intl.NumberFormat(show.lang).format(pin + 1) : "", words: label, right: runsRight(line, show.right), height: Math.max(44 * unit, tall(label) + 10 * unit) }];
    });
    const listH = directions.reduce((sum, row) => sum + row.height + 2 * unit, 0);
    const isEmpty = !title.rows.length && !note.rows.length && !directions.length;
    const signH = isEmpty ? 0 : pad.top + tall(title) + (title.rows.length && note.rows.length ? type.gap * unit : 0) + tall(note) + (listH ? listH + 4 * unit : 0) + pad.bottom;
    const widest = Math.max(0, ...title.rows.map((row) => row.width), ...note.rows.map((row) => row.width), ...directions.flatMap((row) => row.words.rows.map((one) => one.width + 45 * unit)));
    const signW = isEmpty ? 0 : isBelow ? plan.width : Math.max(150 * unit, Math.min(room, widest + 2 * pad.x));
    // Nobody can scroll in a film: a sign that is too high for the picture is drawn smaller.
    const fit = Math.min(1, (isBelow ? stageH * 0.5 : stageH - 16 * unit) / Math.max(1, signH));
    const layout = arrange({ ...plan, signW: signW * fit, signH: signH * fit });
    if (isBelow && layout.stand) {
      const spare = (signW - signW * fit) / 2;
      layout.stand.left += spare;
      layout.stand.tip = clamp(layout.stand.tip - spare, 24 * unit, signW * fit - 24 * unit);
    }
    if (isBelow) {
      // A tall film has the edge of a phone: everything keeps a little distance from it.
      const shift = 12 * unit;
      layout.left += shift;
      layout.right += shift;
      for (const point of layout.points) point.x += shift;
      if (layout.stand) layout.stand.left += shift;
    }
    const stay = pace(`${stop.title} ${stop.note} ${several ? stop.spots.map((spot) => spot.label).join(" ") : ""}`, show.delay) * 1000;
    const from = clock;
    clock += passage + stay;
    return { stop, image: images[index], layout, fit, title, note, right: runsRight(wordsOf(stop), show.right), directions, from, to: clock };
  });

  const paper = show.ground === "sign" ? show.sign : show.ground === "dark" ? "#0a1430" : "#eef3fc";
  const rail = show.ground === "light" ? show.sign : ink(paper);
  // On a ground in the colour of the signs, the signs change places with their letters.
  const [plate, letters] = show.ground === "sign" ? [ink(show.sign), show.sign] : [show.sign, ink(show.sign)];
  const onPaper = ink(paper);
  const onAccent = ink(show.accent);
  const isCallout = show.look === "callout";
  const onSign = isCallout ? "#0a1b3d" : letters;

  const disc = (pen: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string) => {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, radius, 0, Math.PI * 2);
    pen.fill();
  };
  const box = (pen: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number) => {
    pen.beginPath();
    pen.roundRect(x, y, w, h, radius);
  };
  /** Draws a block of lines and returns where the next one begins. */
  const write = (pen: CanvasRenderingContext2D, block: Words, x: number, y: number, align: "left" | "right" | "center", colour: string, right: boolean) => {
    setType(pen, block.weight, block.size);
    pen.fillStyle = colour;
    pen.direction = right ? "rtl" : "ltr";
    pen.textAlign = align;
    pen.textBaseline = "alphabetic";
    block.rows.forEach((row, index) => {
      pen.fillText(row.text, x, y + index * block.size * block.leading + (block.size * block.leading) / 2 + block.size * 0.33);
    });
    return y + tall(block);
  };
  const badge = (pen: CanvasRenderingContext2D, x: number, y: number, radius: number, text: string) => {
    disc(pen, x, y, radius, show.accent);
    pen.fillStyle = onAccent;
    if (text) {
      setType(pen, 900, radius * 1.06);
      pen.textAlign = "center";
      pen.textBaseline = "alphabetic";
      pen.fillText(text, x, y + radius * 0.37);
    }
  };

  function drawLine(pen: CanvasRenderingContext2D, index: number, slide: number) {
    if (!show.line) return;
    const step = width / way.length;
    const place = (at: number) => (show.right ? width - (at + 0.5) * step : (at + 0.5) * step);
    const y = 16 * unit + 22 * unit;
    pen.strokeStyle = rail;
    pen.lineCap = "round";
    pen.lineWidth = 8 * unit;
    pen.beginPath();
    pen.moveTo(place(0), y);
    pen.lineTo(place(way.length - 1), y);
    pen.stroke();
    way.forEach((stop, at) => {
      // A line of very many stations is only a line.
      if (step >= 25 * unit) {
        disc(pen, place(at), y, 10 * unit, rail);
        if (at > index) disc(pen, place(at), y, 5 * unit, paper);
      }
      write(pen, { ...stations[at], weight: at === index ? 900 : 700 }, place(at), y + 22 * unit, "center", onPaper, runsRight(show.stops[stop].title, show.right));
    });
    const from = place(Math.max(0, index - 1));
    const x = from + (place(index) - from) * slide;
    disc(pen, x, y, 18 * unit, rail);
    disc(pen, x, y, 15 * unit, show.accent);
    disc(pen, x, y, 8 * unit, onAccent);
  }

  function drawSign(pen: CanvasRenderingContext2D, scene: Scene, open: number, target: { x: number; y: number } | undefined) {
    const { stand, signW, signH } = scene.layout;
    if (!stand || open <= 0) return;
    const { side, tip } = stand;
    const away = (1 - open) * 10 * unit;
    const x = stand.left + (side === "right" ? away : side === "left" ? -away : 0);
    const y = stand.top + (side === "bottom" || side === "none" ? away : side === "top" ? -away : 0);
    pen.save();
    if (stand.line && target) {
      // The line runs from the marker to its sign.
      pen.lineCap = "round";
      for (const [colour, thick] of [[isCallout ? "#0a1b3d" : letters, isCallout ? 7 : 8], [isCallout ? show.accent : plate, 4]] as const) {
        pen.strokeStyle = colour;
        pen.lineWidth = thick * unit;
        pen.beginPath();
        pen.moveTo(target.x, target.y);
        pen.lineTo(target.x + (stand.line.x - target.x) * open, target.y + (stand.line.y - target.y) * open);
        pen.stroke();
      }
    }
    pen.globalAlpha = open;
    pen.translate(x, y);
    pen.scale(scene.fit, scene.fit);
    const [wide, high] = [signW / scene.fit, signH / scene.fit];
    const { shape, line } = outline(show.look, side, wide, high, tip / scene.fit, unit);
    pen.fillStyle = isCallout ? "#ffffff" : plate;
    if (isCallout) {
      pen.shadowColor = "#0a1b3d59";
      pen.shadowBlur = 16 * unit;
      pen.shadowOffsetY = 5 * unit;
    }
    pen.fill(new Path2D(shape));
    pen.shadowColor = "transparent";
    if (isCallout) {
      pen.fillStyle = show.accent;
      pen.fillRect(0, 0, wide, 7 * unit);
    }
    if (line) {
      pen.strokeStyle = onSign;
      pen.lineWidth = 2.5 * unit;
      pen.stroke(new Path2D(line));
    }
    const centred = show.look === "subtitles";
    const edge = scene.right ? wide - pad.x : pad.x;
    const beside = scene.right ? "right" : "left";
    const [start, align] = centred ? ([wide / 2, "center"] as const) : ([edge, beside] as const);
    let below = write(pen, scene.title, start, pad.top, align, onSign, scene.right);
    if (scene.title.rows.length && scene.note.rows.length) below += type.gap * unit;
    below = write(pen, scene.note, start, below, align, onSign, scene.right);
    if (scene.directions.length) below += (scene.title.rows.length || scene.note.rows.length ? 8 : 0) * unit;
    for (const row of scene.directions) {
      const inward = scene.right ? -1 : 1;
      badge(pen, edge + inward * 15 * unit, below + row.height / 2, 17 * unit, row.badge);
      if (!row.badge) {
        pen.strokeStyle = onAccent;
        pen.lineWidth = 3.2 * unit;
        pen.lineCap = "round";
        pen.lineJoin = "round";
        pen.beginPath();
        const [cx, cy] = [edge + inward * 15 * unit, below + row.height / 2];
        pen.moveTo(cx - inward * 3 * unit, cy - 6 * unit);
        pen.lineTo(cx + inward * 3 * unit, cy);
        pen.lineTo(cx - inward * 3 * unit, cy + 6 * unit);
        pen.stroke();
      }
      write(pen, row.words, edge + inward * 45 * unit, below + (row.height - tall(row.words)) / 2, beside, onSign, row.right);
      below += row.height + 2 * unit;
    }
    pen.restore();
  }

  function drawPointer(pen: CanvasRenderingContext2D, x: number, y: number, scale: number) {
    pen.save();
    pen.translate(x, y);
    pen.scale((32 / 28) * unit * scale, (32 / 28) * unit * scale);
    pen.translate(-3, -2.5);
    pen.shadowColor = "#0a1b3d66";
    pen.shadowBlur = 4 * unit;
    pen.shadowOffsetY = 2 * unit;
    const arrow = new Path2D("M3 2.5V25.5L9 20.2L12.8 29L17.6 26.9L13.8 18.3L22 17.6Z");
    pen.fillStyle = "#ffffff";
    pen.fill(arrow);
    pen.shadowColor = "transparent";
    pen.strokeStyle = "#0a1b3d";
    pen.lineWidth = 2.2;
    pen.lineJoin = "round";
    pen.stroke(arrow);
    pen.restore();
  }

  function draw(pen: CanvasRenderingContext2D, time: number) {
    const index = Math.max(0, scenes.findLastIndex((scene) => time >= scene.from));
    const scene = scenes[index];
    const last = scenes[index - 1];
    const part = moment(time - scene.from);
    const { stop, image, layout } = scene;
    const { left, top, w, h, bar, edge, to } = layout;
    const from = last || isLong(stop) ? depart(last ? { view: last.layout.to, w: last.stop.w, h: last.stop.h } : null, stop, layout) : to;
    const view: View = between(from, to, part.camera);
    const press = index < scenes.length - 1 ? Math.max(0, 1 - (scene.to - time) / pressing) : 0;

    pen.save();
    pen.fillStyle = paper;
    pen.fillRect(0, 0, width, height);
    drawLine(pen, index, last ? part.camera : 1);
    pen.translate(0, lineH);

    // The window, with its frame.
    const [outerX, outerY, outerW, outerH] = [left - edge, top - bar - edge, w + 2 * edge, h + bar + 2 * edge];
    const corner = (show.frame === "Phone" ? 34 : show.frame === "Browser" ? 8 : 4) * unit;
    if (show.frame === "Phone") {
      box(pen, outerX - unit, outerY - unit, outerW + 2 * unit, outerH + 2 * unit, corner);
      pen.fillStyle = "#5e74ae";
      pen.fill();
    }
    box(pen, outerX, outerY, outerW, outerH, corner);
    pen.fillStyle = show.frame === "Phone" ? "#0a1b3d" : show.frame === "Browser" ? "#93a5cc" : "#ffffff";
    pen.fill();
    pen.save();
    box(pen, outerX + edge, outerY + edge, outerW - 2 * edge, outerH - 2 * edge, Math.max(0, corner - edge));
    pen.clip();
    if (bar) {
      pen.fillStyle = "#d5dff2";
      pen.fillRect(outerX, outerY, outerW, bar + edge);
      for (let dot = 0; dot < 3; dot += 1) disc(pen, left + (16.5 + dot * 15) * unit, top - bar / 2, 4.5 * unit, "#93a5cc");
      box(pen, left + 73 * unit, top - bar / 2 - 0.29 * bar, w * 0.46, 0.58 * bar, bar);
      pen.fillStyle = "#ffffff";
      pen.fill();
    }
    pen.beginPath();
    pen.rect(left, top, w, h);
    pen.clip();
    pen.imageSmoothingQuality = "high";
    const picture = (source: HTMLImageElement, alpha: number, x: number, y: number, size: { w: number; h: number }, scale: number) => {
      pen.globalAlpha = alpha;
      pen.drawImage(source, x, y, size.w * scale, size.h * scale);
      pen.globalAlpha = 1;
    };
    if (last && part.swap < 1) {
      // A picture of the same shape moves along with the new one. Any other stays where it was.
      if (isAlike(last.stop, stop)) picture(last.image, 1, left + view.x, top + view.y, stop, view.scale);
      else picture(last.image, 1, last.layout.left + last.layout.to.x, last.layout.top + last.layout.to.y, last.stop, last.layout.to.scale);
    }
    picture(image, last ? part.swap : 1, left + view.x, top + view.y, stop, view.scale);
    const live = stop.spots.map((spot) => ({ x: left + view.x + (spot.x / 100) * stop.w * view.scale, y: top + view.y + (spot.y / 100) * stop.h * view.scale }));
    if (live.length) {
      pen.save();
      // Everything but the light around each marker. One after the other, because two lights may overlap.
      for (const { x, y } of live) {
        pen.beginPath();
        pen.rect(left, top, w, h);
        pen.moveTo(x + layout.light, y);
        pen.arc(x, y, layout.light, 0, Math.PI * 2);
        pen.clip("evenodd");
      }
      pen.globalAlpha = shadeOf(show.look, show.dim) * part.dim;
      pen.fillStyle = "#0a1430";
      pen.fillRect(left, top, w, h);
      pen.restore();
    }
    pen.restore();

    const target = layout.points[0];
    drawSign(pen, scene, part.sign, target);
    live.forEach(({ x, y }, pin) => {
      const isInside = x > left - 2 && x < left + w + 2 && y > top - 2 && y < top + h + 2;
      if (!part.mark || !isInside) return;
      const size = (0.4 + 0.6 * part.mark) * unit;
      pen.globalAlpha = part.mark;
      if (press && !pin) {
        pen.strokeStyle = show.accent;
        pen.lineWidth = 4 * unit;
        pen.globalAlpha = 1 - press;
        pen.beginPath();
        pen.arc(x, y, (20 + 26 * press) * unit, 0, Math.PI * 2);
        pen.stroke();
        pen.globalAlpha = 1;
      }
      disc(pen, x, y, 20 * size, "#ffffff");
      badge(pen, x, y, 17 * size, live.length > 1 ? new Intl.NumberFormat(show.lang).format(pin + 1) : "");
      pen.globalAlpha = 1;
    });
    if (show.pointer && target) {
      const before = last?.layout.points[0];
      const start = before ? { x: before.x + 5 * unit, y: before.y + 6 * unit } : { x: left + w * 0.62, y: top + h * 0.94 };
      const now = travel(start.x, start.y, target.x + 5 * unit, target.y + 6 * unit, part.pointer);
      pen.globalAlpha = before ? 1 : Math.min(1, part.pointer * 3);
      drawPointer(pen, now.x, now.y, press > 0.15 && press < 0.85 ? 0.86 : 1);
      pen.globalAlpha = 1;
    }
    pen.restore();
  }

  return { width, height, seconds: clock / 1000, stops: way.map((at, index) => ({ at, from: scenes[index].from, to: scenes[index].to })), draw };
}
