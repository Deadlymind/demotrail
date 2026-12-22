// The geometry of a tour on screen: how the picture comes closer, which way
// the pointer travels, where the sign stands and what shape it has. The
// player, the editor and the video all ask here, so they agree to the pixel.

export type Box = { left: number; top: number; right: number; bottom: number };
export type Side = "right" | "left" | "bottom" | "top" | "none";
export type Point = { x: number; y: number };
export type View = Point & { scale: number };
export type Size = { w: number; h: number };
export type Stand = { left: number; top: number; side: Side; tip: number };

export type Scene = {
  width: number;
  height: number;
  stop: { w: number; h: number; spots: readonly Point[] };
  look: string;
  frame: string;
  zoom: number;
  /** The size of the sign, or 0 when there is nothing to say. */
  signW: number;
  signH: number;
  /** The whole picture instead of the part around the marker, on a narrow screen. */
  whole?: boolean;
  /** How large everything is that does not depend on the picture. */
  unit?: number;
};
export type Layout = Box & {
  w: number;
  h: number;
  /** The bar above and the edge around the picture. */
  bar: number;
  edge: number;
  narrow: boolean;
  /** There is more of the picture than the window shows. */
  cropped: boolean;
  to: View;
  points: Point[];
  stand: Stand | null;
  signW: number;
  signH: number;
};

/** Needs nothing from outside: its source text goes into every exported tour. */
export function makeStage() {
  const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), Math.max(least, most));
  const short = (value: number) => Math.round(value * 100) / 100;

  /** Starts gently and arrives gently. */
  function ease(part: number): number {
    const p = clamp(part, 0, 1);
    return p < 0.5 ? 4 * p * p * p : 1 - (2 - 2 * p) ** 3 / 2;
  }

  /**
   * Where the corner of the picture sits in the window when the camera looks at
   * a point (0 to 1) of it. The picture always fills the window.
   */
  function camera(width: number, height: number, picture: { w: number; h: number }, scale: number, x: number, y: number): View {
    const along = (room: number, length: number, at: number) => (length <= room ? (room - length) / 2 : clamp(room / 2 - at * length, room - length, 0));
    return { x: along(width, picture.w * scale, x), y: along(height, picture.h * scale, y), scale };
  }

  /** A page captured from top to bottom. Even the longest phone is not that much higher than wide. */
  const isLong = ({ w, h }: Size) => h / w > 2.4;
  const isAlike = (a: Size, b: Size) => Math.abs(a.h / a.w - b.h / b.w) < 0.02;

  const between = (a: View, b: View, part: number): View => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, scale: a.scale + (b.scale - a.scale) * part });

  /** A hand does not move in straight lines: the pointer takes a slight bend. */
  function travel(ax: number, ay: number, bx: number, by: number, part: number): Point {
    const p = ease(part);
    const cx = (ax + bx) / 2 + (by - ay) * 0.18;
    const cy = (ay + by) / 2 - (bx - ax) * 0.18;
    return { x: (1 - p) ** 2 * ax + 2 * (1 - p) * p * cx + p * p * bx, y: (1 - p) ** 2 * ay + 2 * (1 - p) * p * cy + p * p * by };
  }

  const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  /**
   * Finds a place for a sign of this size. One marker: beside it, pointing at
   * it, on the side where it covers the least of the picture. Several markers
   * or none: beside the picture, in a corner or at an edge, away from all of
   * them. Without a marker it is a caption and prefers the lower edge.
   */
  function place(room: Box, picture: Box, markers: readonly Point[], w: number, h: number, gap: number): Stand {
    const inside = (left: number, top: number): Box => {
      const l = clamp(left, room.left, room.right - w);
      const t = clamp(top, room.top, room.bottom - h);
      return { left: l, top: t, right: l + w, bottom: t + h };
    };
    if (markers.length === 1) {
      const [{ x, y }] = markers;
      const spots: { side: Side; fits: boolean; box: Box }[] = [
        { side: "right", fits: x + gap + w <= room.right, box: inside(x + gap, y - h / 2) },
        { side: "left", fits: x - gap - w >= room.left, box: inside(x - gap - w, y - h / 2) },
        { side: "bottom", fits: y + gap + h <= room.bottom, box: inside(x - w / 2, y + gap) },
        { side: "top", fits: y - gap - h >= room.top, box: inside(x - w / 2, y - gap - h) },
      ];
      const beside = spots.filter((spot) => spot.fits && spot.side !== "bottom" && spot.side !== "top");
      const fitting = beside.length ? beside : spots.filter((spot) => spot.fits);
      const [best] = fitting.sort((a, b) => overlap(a.box, picture) - overlap(b.box, picture));
      if (best) {
        const upright = best.side === "right" || best.side === "left";
        return { left: best.box.left, top: best.box.top, side: best.side, tip: upright ? clamp(y - best.box.top, 14, h - 14) : clamp(x - best.box.left, 22, w - 22) };
      }
    }
    // Next to the picture when there is room, not at the far end of a wide screen.
    const [left, middle, right] = [picture.left - gap / 2 - w, (room.left + room.right - w) / 2, picture.right + gap / 2];
    const beside = [left, right].map((x) => inside(x, (room.top + room.bottom - h) / 2));
    const [below, above] = [room.bottom, room.top].map((y) => [left, right, middle].map((x) => inside(x, y)));
    const isCaption = !markers.length && beside.every((box) => overlap(box, picture) > 0);
    const corners = isCaption ? [...below, ...beside, ...above] : [...beside, ...below, ...above];
    const cost = (box: Box) => overlap(box, picture) + markers.reduce((sum, { x, y }) => sum + 60 * overlap(box, { left: x - gap, right: x + gap, top: y - gap, bottom: y + gap }), 0);
    const best = corners.reduce((one, other) => (cost(other) < cost(one) - 1 ? other : one));
    return { left: best.left, top: best.top, side: "none", tip: 0 };
  }

  const isNarrow = (width: number, unit = 1) => width < 640 * unit;
  /** The most room a sign may take in its line of reading. */
  const signRoom = (width: number, look: string, unit = 1) => (isNarrow(width, unit) ? width : look === "subtitles" ? Math.min(760 * unit, width - 48 * unit) : Math.min(360 * unit, width * 0.4));

  /** Puts window, camera and sign in their places. */
  function arrange({ width, height, stop, look, frame, zoom, signW, signH, whole = false, unit = 1 }: Scene): Layout {
    const narrow = isNarrow(width, unit);
    const browser = frame === "Browser";
    const edge = (frame === "Phone" ? (narrow ? 6 : 10) : browser ? 1 : 0) * unit;
    const bar = (browser ? (narrow ? 22 : 30) : 0) * unit;
    const deep = (look === "signpost" ? 18 : look === "bubble" ? 12 : 0) * unit;
    const below = narrow && signH ? signH + deep + 10 * unit : 0;
    const roomW = width - 2 * edge;
    const roomH = Math.max(120 * unit, height - below - bar - 2 * edge);
    const fit = Math.min(roomW / stop.w, roomH / stop.h);
    // On a phone a whole desktop picture would be a stamp, and a long page
    // would be a thread on any screen. The window shows the part around the
    // marker instead, and a button shows the rest.
    const long = isLong(stop);
    const page = Math.min(roomW, roomH * (frame === "Phone" ? 0.49 : 1.6), Math.max(stop.w, 480) * unit) / stop.w;
    const wanted = narrow ? Math.max(roomW / stop.w, roomH / stop.h) : long ? page : fit;
    const count = stop.spots.length;
    const span = (list: readonly number[]) => (Math.max(...list) - Math.min(...list)) / 100;
    const together = count > 1 ? Math.min((roomW - 70 * unit) / (span(stop.spots.map((spot) => spot.x)) * stop.w + 1), (roomH - 70 * unit) / (span(stop.spots.map((spot) => spot.y)) * stop.h + 1)) : Number.POSITIVE_INFINITY;
    const near = clamp(wanted, fit, Math.max(fit, Math.min(long ? wanted : fit * 2.6, together)));
    const cropped = near > fit * 1.08;
    const isWhole = whole && cropped;
    const base = isWhole ? fit : near;
    const w = Math.min(roomW, stop.w * base);
    const h = Math.min(roomH, stop.h * base);
    const left = (width - w) / 2;
    const top = narrow ? bar + edge : (height - bar - h) / 2 + bar;
    const middle = count ? { x: stop.spots.reduce((sum, spot) => sum + spot.x, 0) / count, y: stop.spots.reduce((sum, spot) => sum + spot.y, 0) / count } : { x: 50, y: long ? 0 : 50 };
    // Several markers have to be seen together, so the camera stays back. On a
    // phone the part around the marker is close already and comes no closer.
    const closer = count !== 1 || isWhole ? base : narrow ? Math.max(base, fit * zoom) : base * zoom;
    const to = camera(w, h, stop, closer, middle.x / 100, middle.y / 100);
    const points = stop.spots.map((spot) => ({ x: left + to.x + (spot.x / 100) * stop.w * to.scale, y: top + to.y + (spot.y / 100) * stop.h * to.scale }));
    const box = { left, top, right: left + w, bottom: top + h };
    let stand: Stand | null = null;
    if (signH && narrow) stand = { left: 0, top: top + h + edge + 10 * unit + deep, side: count === 1 ? "bottom" : "none", tip: count ? clamp(points[0].x, 24 * unit, width - 24 * unit) : 0 };
    else if (signH && look === "subtitles") stand = { left: (width - signW) / 2, top: Math.min(height - signH - 12 * unit, top + h - signH - 24 * unit), side: "none", tip: 0 };
    else if (signH) stand = place({ left: 8 * unit, top: 8 * unit, right: width - 8 * unit, bottom: height - 8 * unit }, { ...box, top: top - bar }, points, signW, signH, 52 * unit);
    return { ...box, w, h, bar, edge, narrow, cropped, to, points, stand, signW, signH };
  }

  /**
   * Where the camera sets out for the next stop: from where it is, when the new
   * picture has the shape of the last one. Otherwise it begins with the whole
   * window, and on a long page at the top, so that the page scrolls to its marker.
   */
  function depart(last: (Size & { view: View }) | null, stop: Size, { w, h, to }: Pick<Layout, "w" | "h" | "to">): View {
    if (last && isAlike(last, stop)) return { ...last.view, scale: (last.view.scale * last.w) / stop.w };
    return isLong(stop) ? camera(w, h, stop, to.scale, 0.5, 0) : camera(w, h, stop, Math.max(w / stop.w, h / stop.h), 0.5, 0.5);
  }

  type Corner = [x: number, y: number];
  /** A closed line through the points, with its corners rounded. */
  function rounded(points: readonly Corner[], radius: readonly number[]): string {
    let path = "";
    points.forEach(([x, y], index) => {
      const [ax, ay] = points[(index + points.length - 1) % points.length];
      const [bx, by] = points[(index + 1) % points.length];
      const [before, after] = [Math.hypot(ax - x, ay - y) || 1, Math.hypot(bx - x, by - y) || 1];
      const r = Math.min(radius[index], before / 2, after / 2);
      path += `${index ? "L" : "M"}${short(x + ((ax - x) / before) * r)} ${short(y + ((ay - y) / before) * r)}Q${short(x)} ${short(y)} ${short(x + ((bx - x) / after) * r)} ${short(y + ((by - y) / after) * r)}`;
    });
    return `${path}Z`;
  }

  /** The same outline, this much further inside. The points run clockwise. */
  function inset(points: readonly Corner[], by: number): Corner[] {
    const edges = points.map(([ax, ay], index) => {
      const [bx, bY] = points[(index + 1) % points.length];
      const length = Math.hypot(bx - ax, bY - ay) || 1;
      const [ux, uy] = [(bx - ax) / length, (bY - ay) / length];
      return { x: ax - uy * by, y: ay + ux * by, ux, uy };
    });
    return edges.map((edge, index): Corner => {
      const last = edges[(index + edges.length - 1) % edges.length];
      const cross = last.ux * edge.uy - last.uy * edge.ux;
      if (Math.abs(cross) < 0.001) return [edge.x, edge.y];
      const along = ((edge.x - last.x) * edge.uy - (edge.y - last.y) * edge.ux) / cross;
      return [last.x + last.ux * along, last.y + last.uy * along];
    });
  }

  /**
   * The shape of a sign around a text of this size. `shape` is the plate,
   * `line` the white line inside its edge. A signpost ends in a point on the
   * side of its marker, a bubble in a small tail.
   */
  function outline(look: string, side: Side, w: number, h: number, tip: number, unit = 1, deep = (side === "top" || side === "bottom" ? 18 : 26) * unit): { shape: string; line: string } {
    const corners: Corner[] = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
    const points: Record<Side, Corner[]> = { none: [], top: [[tip, h + deep]], bottom: [[tip, -deep]], right: [[-deep, tip]], left: [[w + deep, tip]] };
    const after = { none: 4, bottom: 1, left: 2, top: 3, right: 4 }[side];
    if (look === "callout" || look === "subtitles") return { shape: rounded(corners, [0, 0, 0, 0].map(() => 2 * unit)), line: "" };
    if (look === "bubble") {
      const r = 18 * unit;
      const [half, long] = [10 * unit, 12 * unit];
      const tails: Record<Side, Corner[]> = {
        none: [],
        bottom: [
          [tip - half, 0],
          [tip, -long],
          [tip + half, 0],
        ],
        left: [
          [w, tip - half],
          [w + long, tip],
          [w, tip + half],
        ],
        top: [
          [tip + half, h],
          [tip, h + long],
          [tip - half, h],
        ],
        right: [
          [0, tip + half],
          [-long, tip],
          [0, tip - half],
        ],
      };
      return { shape: rounded([...corners.slice(0, after), ...tails[side], ...corners.slice(after)], [...[r, r, r, r].slice(0, after), ...tails[side].map(() => 2 * unit), ...[r, r, r, r].slice(after)]), line: "" };
    }
    const plate = [...corners.slice(0, after), ...points[side], ...corners.slice(after)];
    return { shape: rounded(plate, plate.map(() => 12 * unit)), line: rounded(inset(plate, 5 * unit), plate.map(() => 8 * unit)) };
  }

  /**
   * What is under way this many milliseconds after leaving a stop, each part
   * from 0 to 1: the new picture comes in, the camera moves, the pointer
   * travels, and only when it has arrived the marker lights up and the sign opens.
   */
  function moment(time: number) {
    const part = (from: number, to: number) => clamp((time - from) / (to - from), 0, 1);
    return { swap: part(0, 240), camera: ease(part(60, 820)), pointer: part(40, 880), dim: part(500, 900), mark: part(780, 960), sign: part(860, 1060) };
  }
  /** How long the way from one stop to the next takes. */
  const passage = 1060;

  /** Seconds a stop stays when nobody clicks: never shorter than it takes to read. */
  function pace(text: string, seconds: number): number {
    const signs = (text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) ?? []).length;
    const words = text.split(/\s+/).filter(Boolean).length;
    return clamp(1.2 + words * 0.28 + signs * 0.12, seconds, 40);
  }

  /** The colour of letters that can be read on this background. */
  function ink(background: string, dark = "#0a1b3d"): string {
    const light = (colour: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const part = Number.parseInt(colour.slice(at, at + 2), 16) / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
    };
    return light(background) / light(dark) > 1.05 / light(background) ? dark : "#ffffff";
  }

  return { clamp, ease, camera, isLong, isAlike, between, travel, place, signRoom, arrange, depart, outline, moment, passage, pace, ink };
}
export type Stage = ReturnType<typeof makeStage>;
export const { ease, camera, isLong, isAlike, between, travel, place, signRoom, arrange, depart, outline, moment, passage, pace, ink } = makeStage();
