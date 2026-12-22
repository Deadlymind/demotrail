import type { Chart, Track } from "./ways";

// From columns and lanes to pixels: where each stop of the route map stands
// and the way every line takes between them.

export type MapSizes = {
  /** From the middle of one stop to the next one. */
  column: number;
  /** A lane with stops on it, and one that only lines run through. */
  lane: number;
  slim: number;
  /** The plate of a stop. */
  plateW: number;
  plateH: number;
  /** Free space around everything. */
  edge: number;
  /** How far two lines that run side by side stay apart. */
  apart: number;
  round: number;
};
export type MapPlan = {
  width: number;
  height: number;
  /** The middle of each stop. */
  stops: { at: number; x: number; y: number }[];
  lines: { track: Track; path: string; middle: { x: number; y: number }; arrow: { x: number; y: number } }[];
};

type Corner = [x: number, y: number];

/** A line through the points, with its corners rounded. */
export function bend(points: readonly Corner[], round: number): string {
  return points
    .map(([x, y], index) => {
      if (!index) return `M${x} ${y}`;
      const next = points[index + 1];
      if (!next) return `L${x} ${y}`;
      const [px, py] = points[index - 1];
      const [before, after] = [Math.hypot(x - px, y - py), Math.hypot(next[0] - x, next[1] - y)];
      const r = Math.min(round, before / 2, after / 2);
      if (!r) return "";
      return `L${x - ((x - px) / before) * r} ${y - ((y - py) / before) * r}Q${x} ${y} ${x + ((next[0] - x) / after) * r} ${y + ((next[1] - y) / after) * r}`;
    })
    .join("");
}

export function planMap(chart: Chart, sizes: MapSizes, flip = false): MapPlan {
  const { column, plateW, edge, apart } = sizes;
  const busy = new Set(chart.places.map((place) => place.lane));
  const laneY: number[] = [];
  let height = edge;
  for (let lane = 0; lane < chart.lanes; lane += 1) {
    const tall = busy.has(lane) ? sizes.lane : sizes.slim;
    laneY.push(height + (busy.has(lane) ? sizes.plateH / 2 : tall / 2));
    height += tall;
  }
  height += edge;
  const x0 = edge + plateW / 2;
  const columnX = (at: number) => x0 + at * column;
  const width = columnX(chart.columns - 1) + plateW / 2 + edge;
  const placeOf = new Map(chart.places.map((place) => [place.at, place]));

  // Lines that turn in the same gap between two columns must not lie on top of
  // each other, except where they fork or join.
  type Turn = { gap: number; key: string; from: number; to: number };
  const turns: Turn[] = [];
  const turn = (gap: number, key: string, a: number, b: number) => {
    const known = turns.find((one) => one.gap === gap && one.key === key);
    if (known) {
      known.from = Math.min(known.from, a, b);
      known.to = Math.max(known.to, a, b);
    } else turns.push({ gap, key, from: Math.min(a, b), to: Math.max(a, b) });
  };
  const routes = chart.tracks.map((track) => {
    const [from, to] = [placeOf.get(track.from), placeOf.get(track.to)];
    if (!from || !to) throw new Error("A line without a stop");
    const [y1, y2, y] = [laneY[from.lane], laneY[to.lane], laneY[track.lane]];
    const leaves = y !== y1 ? { gap: from.column, key: `out${track.from}` } : null;
    const joins = y !== y2 ? { gap: to.column - 1, key: `in${track.to}` } : null;
    if (leaves) turn(leaves.gap, leaves.key, y1, y);
    if (joins) turn(joins.gap, joins.key, y, y2);
    return { track, from, to, y1, y2, y, leaves, joins };
  });
  const slotOf = new Map<string, number>();
  const slotsIn = new Map<number, number>();
  for (const gap of new Set(turns.map((one) => one.gap))) {
    const ends: number[] = [];
    // The lines that leave turn first, then those that arrive.
    const here = turns.filter((one) => one.gap === gap).sort((a, b) => Number(b.key.startsWith("out")) - Number(a.key.startsWith("out")) || a.from - b.from);
    for (const one of here) {
      let slot = ends.findIndex((end) => end < one.from - 1);
      if (slot < 0) slot = ends.push(0) - 1;
      ends[slot] = one.to;
      slotOf.set(gap + one.key, slot);
    }
    slotsIn.set(gap, ends.length);
  }
  const turnX = ({ gap, key }: { gap: number; key: string }) => {
    const slot = slotOf.get(gap + key) ?? 0;
    // Outside the first and the last column a line stays close to the plates.
    if (gap < 0) return columnX(0) - plateW / 2 - 24 - slot * apart;
    if (gap >= chart.columns - 1) return columnX(gap) + plateW / 2 + 22 + slot * apart;
    return columnX(gap) + column / 2 + (slot - ((slotsIn.get(gap) ?? 1) - 1) / 2) * apart;
  };

  const mirror = (x: number) => (flip ? width - x : x);
  const ways = routes.map(({ track, from, to, y1, y2, y, leaves, joins }) => {
    const [x1, x2] = [columnX(from.column), columnX(to.column)];
    const points: Corner[] = [[x1, y1]];
    if (leaves) points.push([turnX(leaves), y1], [turnX(leaves), y]);
    if (joins) points.push([turnX(joins), y], [turnX(joins), y2]);
    points.push([x2, y2]);
    return { track, points, x2, y2 };
  });

  // Every line has a knob to take hold of. It sits where no plate and no other
  // knob is in the way, as close to the middle of the line as that allows.
  const plates = chart.places.map((place) => ({ x: columnX(place.column), y: laneY[place.lane] }));
  const isFree = (x: number, y: number) => plates.every((plate) => Math.abs(plate.x - x) > plateW / 2 + 14 || y < plate.y - sizes.plateH / 2 - 12 || y > plate.y + sizes.plateH / 2 + 46);
  const options = ways.map(({ points }) => {
    const list: { x: number; y: number }[] = [];
    for (let index = 1; index < points.length; index += 1) {
      const [[ax, ay], [bx, by]] = [points[index - 1], points[index]];
      const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 6));
      for (let step = 0; step <= steps; step += 1) {
        const [x, py] = [ax + ((bx - ax) * step) / steps, ay + ((by - ay) * step) / steps];
        if (isFree(x, py)) list.push({ x, y: py });
      }
    }
    return list;
  });
  const knobs = new Map<number, { x: number; y: number }>();
  for (const index of ways.map((_, one) => one).sort((one, other) => options[one].length - options[other].length)) {
    const list = options[index];
    const [first] = ways[index].points;
    let best = { x: first[0] + plateW / 2 + 20, y: first[1] };
    let most = Number.NEGATIVE_INFINITY;
    list.forEach((point, at) => {
      const room = Math.min(50, ...[...knobs.values()].map((knob) => Math.hypot(knob.x - point.x, knob.y - point.y)));
      const score = room * 10 - Math.abs(at - (list.length - 1) / 2);
      if (score <= most) return;
      most = score;
      best = point;
    });
    knobs.set(index, best);
  }

  const lines = ways.map(({ track, points, x2, y2 }, index) => {
    const middle = knobs.get(index) ?? { x: 0, y: 0 };
    return { track, path: bend(points.map(([x, y]): Corner => [mirror(x), y]), sizes.round), middle: { x: mirror(middle.x), y: middle.y }, arrow: { x: mirror(x2 - plateW / 2 - 3), y: y2 } };
  });
  return { width, height, stops: chart.places.map(({ at, column: c, lane }) => ({ at, x: mirror(columnX(c)), y: laneY[lane] })), lines };
}
