// The geometry of a tour on screen: how the picture comes closer, which way
// the pointer travels, where the sign stands and what shape it has. The
// player, the editor and the video all ask here, so they agree to the pixel.

export type Box = { left: number; top: number; right: number; bottom: number };
export type Side = "right" | "left" | "bottom" | "top" | "none";
export type Point = { x: number; y: number };
export type View = Point & { scale: number };
export type Size = { w: number; h: number };
/** Where a sign stands, on which side of its marker, and where on that side its point is. */
export type Stand = { left: number; top: number; side: Side; tip: number; /** The far end of the line that comes from the marker. */ line: Point | null };

export type Scene = {
  width: number;
  height: number;
  stop: Size & { spots: readonly Point[] };
  look: string;
  frame: string;
  zoom: number;
  /** The size of the sign, or 0 when there is nothing to say. */
  signW: number;
  signH: number;
  /** The whole picture instead of the part around the marker, on a narrow screen. */
  whole?: boolean;
  /** Read from right to left. */
  right?: boolean;
  /** False for a tour without a single word: no room is kept for signs. */
  words?: boolean;
  /** Free space at the two ends, where the picture or its sign moves to the side. */
  side?: number;
  /** How large everything is that does not depend on the picture. */
  unit?: number;
};
/** The window with the picture in it. */
export type Opening = Box &
  Size & {
    /** The bar above and the edge around the picture. */
    bar: number;
    edge: number;
    /** The sign stands below the picture. */
    narrow: boolean;
    /** There is more of the picture than the window shows. */
    cropped: boolean;
    /** How far the light around a marker reaches. */
    light: number;
    /** On how many sides of the picture there is room for a sign, and how wide it may be there. */
    fields: number;
    beside: number;
  };
export type Layout = Opening & {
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

  /** How far a point is from a box. 0 inside it. */
  const distance = ({ x, y }: Point, box: Box) => Math.hypot(Math.max(box.left - x, 0, x - box.right), Math.max(box.top - y, 0, y - box.bottom));

  /** How far the point of a sign sticks out: to the side, or up and down. */
  const pointOf = (look: string, upright: boolean, unit: number) => (look === "signpost" ? (upright ? 18 : 26) : look === "bubble" ? 12 : 0) * unit;

  type Case = { room: Box; picture: Box; markers: readonly Point[]; light: number; w: number; h: number; look: string; right: boolean; fields: number; unit: number };

  /**
   * Finds a place for a sign of this size. Where there is room it stands beside
   * the picture and covers nothing of it. Otherwise it stands in the picture,
   * outside the light around the marker. Several markers have it in a corner,
   * away from all of them, and without a marker it always has the same corner.
   */
  function place({ room, picture, markers, light, w, h, look, right, fields, unit }: Case): Stand {
    const boxAt = (left: number, top: number): Box => {
      const l = clamp(left, room.left, room.right - w);
      const t = clamp(top, room.top, room.bottom - h);
      return { left: l, top: t, right: l + w, bottom: t + h };
    };
    const [long, short] = [pointOf(look, false, unit), pointOf(look, true, unit)];
    const middle = { x: markers.reduce((sum, { x }) => sum + x, 0) / markers.length, y: markers.reduce((sum, { y }) => sum + y, 0) / markers.length };
    /** The sign with its point towards its marker. The line ends a little inside the sign, which lies on top of it. */
    const facing = (side: Side, { left, top }: Box): Stand => {
      const upright = side === "top" || side === "bottom";
      const tip = upright ? clamp(middle.x - left, 22 * unit, w - 22 * unit) : clamp(middle.y - top, 14 * unit, h - 14 * unit);
      const into = 9 * unit;
      const ends: Record<Side, Point | null> = { none: null, right: { x: left - long + into, y: top + tip }, left: { x: left + w + long - into, y: top + tip }, bottom: { x: left + tip, y: top - short + into }, top: { x: left + tip, y: top + h + short - into } };
      return { left, top, side, tip, line: ends[side] };
    };
    const still = ({ left, top }: Box, line: Point | null = null): Stand => ({ left, top, side: "none", tip: 0, line });

    if (fields) {
      const first: Side = right ? "right" : "left";
      // Between two fields the sign takes the one its marker is closer to.
      const side: Side = fields === 1 || !markers.length ? first : middle.x < (picture.left + picture.right) / 2 ? "left" : "right";
      const left = fields === 1 ? (right ? room.right : room.left) : side === "left" ? picture.left - 18 * unit - long - w : picture.right + 18 * unit + long;
      const box = boxAt(left, markers.length ? middle.y - h / 2 : picture.bottom - 24 * unit - h);
      return markers.length === 1 ? facing(side, box) : still(box);
    }

    const gap = light + 8 * unit;
    /** What it costs to stand here: every part of the picture that is covered, and far more for the light of a marker. */
    const cost = (box: Box, more: number) => overlap(box, picture) + more * unit * unit + markers.reduce((sum, marker) => sum + Math.max(0, gap - distance(marker, box)) * 4000 * unit, 0);
    const cheapest = <T extends { box: Box; more: number }>(list: readonly T[]) => list.reduce((one, other) => (cost(other.box, other.more) < cost(one.box, one.more) ? other : one));
    if (markers.length === 1) {
      const { x, y } = middle;
      const sides: { side: Side; fits: boolean; box: Box; more: number }[] = [
        { side: "right", fits: x + gap + long + w <= room.right, box: boxAt(x + gap + long, y - h / 2), more: 0 },
        { side: "left", fits: x - gap - long - w >= room.left, box: boxAt(x - gap - long - w, y - h / 2), more: 0 },
        { side: "bottom", fits: y + gap + short + h <= room.bottom, box: boxAt(x - w / 2, y + gap + short), more: 4000 },
        { side: "top", fits: y - gap - short - h >= room.top, box: boxAt(x - w / 2, y - gap - short - h), more: 4000 },
      ];
      const fitting = sides.filter(({ fits }) => fits);
      if (fitting.length) {
        const { side, box } = cheapest(fitting);
        return facing(side, box);
      }
    }
    const far = 24 * unit;
    const [l, r, t, b] = [picture.left + far, picture.right - far - w, picture.top + far, picture.bottom - far - h];
    const [start, end] = right ? [r, l] : [l, r];
    const corners = [
      [start, b],
      [end, b],
      [start, t],
      [end, t],
      [(l + r) / 2, b],
      [(l + r) / 2, t],
      [start, (t + b) / 2],
      [end, (t + b) / 2],
    ].map(([left, top], index) => ({ box: boxAt(left, top), more: index * 40 }));
    const { box } = markers.length ? cheapest(corners) : corners[0];
    return still(box, markers.length === 1 ? { x: clamp(middle.x, box.left + far, box.right - far), y: clamp(middle.y, box.top + far, box.bottom - far) } : null);
  }

  /** As slim as a phone, or as a column of text. */
  const isSlim = (width: number, unit = 1) => width < 640 * unit;
  /** The edge around the picture and the bar above it. */
  function rim({ width, frame, unit = 1 }: Pick<Scene, "width" | "frame" | "unit">) {
    const slim = isSlim(width, unit);
    return { edge: (frame === "Phone" ? (slim ? 6 : 10) : frame === "Browser" ? 1 : 0) * unit, bar: (frame === "Browser" ? (slim ? 22 : 30) : 0) * unit };
  }
  /** The window for a long page is this wide when it is this high. */
  const pageWidth = ({ stop, frame, unit = 1 }: Pick<Scene, "stop" | "frame" | "unit">, high: number) => Math.min(high * (frame === "Phone" ? 0.49 : 1.6), Math.max(stop.w, 480) * unit);
  /** The distance between the picture and a sign beside it. With the sign itself it takes at least 220 more. */
  const airOf = (look: string, unit: number) => 18 * unit + pointOf(look, false, unit);

  /**
   * Whether the sign stands below the picture, as on a phone. In a slim but low
   * window, such as a tour in a blog or the editor on a small screen, an upright
   * picture would be a stamp above its sign although there is room at its sides.
   */
  function isNarrow(scene: Scene): boolean {
    const { width, height, stop, look, words = true, side = 20, unit = 1 } = scene;
    const { edge, bar } = rim(scene);
    const high = height - bar - 2 * edge;
    const wide = isLong(stop) ? pageWidth(scene, high) : (high * stop.w) / stop.h;
    return isSlim(width, unit) && (!words || wide + 2 * edge + 2 * side * unit + 220 * unit + airOf(look, unit) > width);
  }

  /** How large the picture is, where its window stands and what is left beside it. */
  function open(scene: Scene): Opening & { fit: number; base: number } {
    const { width, height, stop, look, signH, whole = false, right = false, words = true, side = 20, unit = 1 } = scene;
    const narrow = isNarrow(scene);
    const { edge, bar } = rim(scene);
    const below = narrow && signH ? signH + pointOf(look, true, unit) + 10 * unit : 0;
    const roomH = Math.max(120 * unit, height - below - bar - 2 * edge);
    // On a phone a whole desktop picture would be a stamp, and a long page
    // would be a thread on any screen. The window shows the part around the
    // marker instead, and a button shows the rest.
    const long = isLong(stop);
    const span = (list: readonly number[]) => (Math.max(...list) - Math.min(...list)) / 100;
    const size = (roomW: number) => {
      const fit = Math.min(roomW / stop.w, roomH / stop.h);
      const page = Math.min(roomW, pageWidth(scene, roomH)) / stop.w;
      const wanted = narrow ? Math.max(roomW / stop.w, roomH / stop.h) : long ? page : fit;
      const together = stop.spots.length > 1 ? Math.min((roomW - 70 * unit) / (span(stop.spots.map((spot) => spot.x)) * stop.w + 1), (roomH - 70 * unit) / (span(stop.spots.map((spot) => spot.y)) * stop.h + 1)) : Number.POSITIVE_INFINITY;
      const near = clamp(wanted, fit, Math.max(fit, Math.min(long ? wanted : fit * 2.6, together)));
      const cropped = near > fit * 1.08;
      const base = whole && cropped ? fit : near;
      return { fit, base, cropped, w: Math.min(roomW, stop.w * base), h: Math.min(roomH, stop.h * base) };
    };

    let shown = size(width - 2 * edge);
    let fields = 0;
    let beside = 0;
    const margin = side * unit;
    if (!narrow && words && look !== "subtitles") {
      // Words stand beside the picture. It moves to the end of the window for them,
      // and gives up to a fifth of its width when there would not be enough room.
      const air = airOf(look, unit);
      const needs = 220 * unit + air;
      const most = width - 2 * edge - 2 * margin - needs;
      const smaller = shown.w <= most ? shown : size(Math.max(1, most));
      if (smaller.w >= shown.w * 0.8) {
        shown = smaller;
        const free = width - 2 * edge - 2 * margin - shown.w;
        fields = free / 2 >= needs ? 2 : 1;
        beside = free / fields - air;
      }
    }
    const { w, h } = shown;
    const left = fields === 1 ? (right ? margin + edge : width - margin - edge - w) : (width - w) / 2;
    const top = narrow ? bar + edge : (height - bar - h) / 2 + bar;
    return { ...shown, left, top, right: left + w, bottom: top + h, bar, edge, narrow, light: Math.min(76 * unit, w * 0.16), fields, beside };
  }

  /** Puts window, camera and sign in their places. */
  function arrange(scene: Scene): Layout {
    const { width, height, stop, look, zoom, signW, signH, whole = false, right = false, side = 20, unit = 1 } = scene;
    const { fit, base, ...opening } = open(scene);
    const { left, top, w, h, narrow, cropped, edge, light, fields } = opening;
    const count = stop.spots.length;
    const middle = count ? { x: stop.spots.reduce((sum, spot) => sum + spot.x, 0) / count, y: stop.spots.reduce((sum, spot) => sum + spot.y, 0) / count } : { x: 50, y: isLong(stop) ? 0 : 50 };
    // Several markers have to be seen together, so the camera stays back. On a
    // phone the part around the marker is close already and comes no closer.
    const closer = count !== 1 || (whole && cropped) ? base : narrow ? Math.max(base, fit * zoom) : base * zoom;
    const to = camera(w, h, stop, closer, middle.x / 100, middle.y / 100);
    const points = stop.spots.map((spot) => ({ x: left + to.x + (spot.x / 100) * stop.w * to.scale, y: top + to.y + (spot.y / 100) * stop.h * to.scale }));
    let stand: Stand | null = null;
    if (signH && narrow) stand = { left: 0, top: top + h + edge + 10 * unit + pointOf(look, true, unit), side: count === 1 ? "bottom" : "none", tip: count ? clamp(points[0].x, 24 * unit, width - 24 * unit) : 0, line: null };
    else if (signH && look === "subtitles") {
      // At the lower edge, like in the cinema, or at the upper one when a marker is down there.
      const at = (width - signW) / 2;
      const [low, high] = [Math.min(height - signH - 12 * unit, top + h - signH - 24 * unit), top + 24 * unit];
      const hides = (y: number) => points.filter((point) => distance(point, { left: at, top: y, right: at + signW, bottom: y + signH }) < 34 * unit).length;
      stand = { left: at, top: hides(low) > hides(high) ? high : low, side: "none", tip: 0, line: null };
    } else if (signH) {
      const [ends, air] = [fields ? side * unit : 8 * unit, 8 * unit];
      stand = place({ room: { left: ends, top: air, right: width - ends, bottom: height - air }, picture: opening, markers: points, light, w: signW, h: signH, look, right, fields, unit });
    }
    return { ...opening, to, points, stand, signW, signH };
  }

  /** The most room a sign may take in its line of reading. Below the picture it has all of it. */
  function signRoom(scene: Scene): number {
    const { width, look, unit = 1 } = scene;
    const { narrow, beside, w, points, light } = arrange({ ...scene, signW: 0, signH: 0 });
    if (narrow) return width;
    if (look === "subtitles") return Math.min(760 * unit, width - 48 * unit);
    if (beside) return Math.min(360 * unit, beside);
    // On the picture it has to fit beside the light of its marker.
    const [first] = points;
    const free = points.length === 1 ? Math.max(first.x, width - first.x) - light - pointOf(look, false, unit) - 16 * unit : width;
    return clamp(points.length ? Math.min(width * 0.4, free) : w * 0.4, 200 * unit, 360 * unit);
  }

  /** The subtitles have a picture that is darker only a little: they need no light on them. */
  const shadeOf = (look: string, dim: number) => (look === "subtitles" ? dim * 0.6 : dim);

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
  function outline(look: string, side: Side, w: number, h: number, tip: number, unit = 1, deep = pointOf(look, side === "top" || side === "bottom", unit)): { shape: string; line: string } {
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
      const [half, long] = [10 * unit, deep];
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

  /** All that somebody wrote on the sign of a stop. */
  const wordsOf = ({ title, note, spots }: { title: string; note: string; spots: readonly { label: string }[] }) => [title, note, ...spots.map((spot) => spot.label)].join(" ");
  /**
   * Whether words run from right to left. They go with the page around them as long as that can be right:
   * an Arabic sentence is often full of Latin names, but an English one hardly ever has Arabic words in it.
   */
  function runsRight(text: string, right: boolean): boolean {
    const letters: readonly string[] = text.match(/\p{L}/gu) ?? [];
    const others = letters.filter((letter) => /[\p{sc=Arab}\p{sc=Hebr}\p{sc=Syrc}\p{sc=Thaa}]/u.test(letter));
    return letters.length ? others.length > (right ? 0 : letters.length / 2) : right;
  }

  return { clamp, ease, camera, isLong, isAlike, between, travel, distance, isSlim, isNarrow, signRoom, arrange, depart, shadeOf, outline, moment, passage, pace, ink, wordsOf, runsRight };
}
export type Stage = ReturnType<typeof makeStage>;
export const { ease, camera, isLong, isAlike, between, travel, distance, isNarrow, signRoom, arrange, depart, shadeOf, outline, moment, passage, pace, ink, wordsOf, runsRight } = makeStage();
