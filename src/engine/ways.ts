// Which way leads where. The first half decides where a visitor goes next. It
// is written as one closed function, because an exported tour carries exactly
// this code with it. The second half looks at a whole tour from above: who can
// be reached, where it ends, and how to draw it as a map.

type Stop = { id: string; spots: readonly { target: string }[] };

/** Needs nothing from outside: its source text goes into every exported tour. */
export function makeWays() {
  /** Where a marker leads: the index of a stop, -1 for the end of the tour, -2 for a web address. */
  function goal(stops: readonly Stop[], at: number, target: string): number {
    if (target === "") return at + 1 < stops.length ? at + 1 : 0;
    if (/^(https?:|mailto:|tel:)/i.test(target)) return -2;
    return stops.findIndex((stop) => stop.id === target);
  }

  /**
   * The stop that "Next", the tour playing by itself and the video go to, or -1
   * at the end. The first marker shows the main way. A stop without markers
   * passes on to the one after it. The way back to the start is the end.
   */
  function lead(stops: readonly Stop[], at: number): number {
    for (const spot of stops[at].spots) {
      const to = goal(stops, at, spot.target);
      if (to === -2 || to === at) continue;
      return to > 0 ? to : -1;
    }
    return at + 1 < stops.length ? at + 1 : -1;
  }

  /** The main way from here on, starting with this stop. */
  function ahead(stops: readonly Stop[], at: number): number[] {
    const way = [at];
    for (let to = lead(stops, at); to >= 0 && !way.includes(to); to = lead(stops, to)) way.push(to);
    return way;
  }

  /** What stands beside a marker: its own words, or where it leads. */
  function caption(stops: readonly (Stop & { title: string })[], at: number, spot: { label: string; target: string }, words: { goTo: string; stop: string; arrived: string }): string {
    if (spot.label) return spot.label;
    const to = goal(stops, at, spot.target);
    if (to === -2) return spot.target.replace(/^(https?:\/\/|mailto:|tel:)/i, "");
    if (to < 0) return words.arrived;
    const title = stops[to].title || words.stop.replace("{number}", String(to + 1));
    return words.goTo.replace("{title}", () => title);
  }

  return { goal, lead, ahead, caption };
}
export type Ways = ReturnType<typeof makeWays>;
export const { goal, lead, ahead, caption } = makeWays();

/** One way out of a stop. `pin` is the marker, or -1 for the "Next" button where no marker leads to a stop. */
export type Way = { from: number; pin: number; to: number };

/** True when visitors leave this stop with the "Next" button only: it has no marker, or none that leads on in the tour. */
export const goesOnByItself = (stops: readonly Stop[], at: number): boolean =>
  stops[at].spots.every((spot) => {
    const to = goal(stops, at, spot.target);
    return to === -2 || to === at;
  });

export function waysOf(stops: readonly Stop[], markersOnly = false): Way[] {
  return stops.flatMap((stop, from): Way[] => {
    const marked = stop.spots.map((spot, pin) => ({ from, pin, to: goal(stops, from, spot.target) }));
    return markersOnly || !goesOnByItself(stops, from) ? marked : [...marked, { from, pin: -1, to: lead(stops, from) }];
  });
}

export type Finding =
  /** Nobody gets to this stop, nor to the `more` stops behind it. A road from the stop `from` would open them all. */
  | { kind: "lost"; at: number; from: number; more: number }
  /** There is no marker here and on `count` stops in all, although the tour goes on. */
  | { kind: "bare"; at: number; count: number }
  /** The way stops here, although this is not the end. Only for visitors who follow markers and nothing else. */
  | { kind: "stuck"; at: number }
  /** The way runs in a circle, and nobody gets out of it. This is its last stop. */
  | { kind: "circle"; at: number }
  /** This marker leads to the stop it is on. */
  | { kind: "self"; at: number; pin: number };

/** What a repair can put right. */
export type Fault = Extract<Finding, { kind: "lost" | "circle" | "self" }>;
export const isFault = (finding: Finding): finding is Fault => finding.kind === "lost" || finding.kind === "circle" || finding.kind === "self";

export type Survey = {
  reached: boolean[];
  ends: boolean[];
  findings: Finding[];
  /** Different ways from the start to an end, without passing a stop twice. */
  routes: number;
  /** True when there are more than were counted. */
  more: boolean;
  /** Stops on the longest of these ways. */
  longest: number;
};

const enough = 500;
/** As many markers as a stop can have, less the two that a repair may add. */
const full = 29;

/**
 * Walks every way through the tour and notes what a visitor would stumble over.
 * With `markersOnly` nobody uses the "Next" button.
 */
export function survey(stops: readonly Stop[], markersOnly = false): Survey {
  const count = stops.length;
  const ways = waysOf(stops, markersOnly);
  const next = stops.map((_, at) => [...new Set(ways.filter((way) => way.from === at && way.to >= 0 && way.to !== at).map((way) => way.to))]);
  // A link opens beside the tour, so it is no end of it.
  const ends = stops.map((_, at) => (markersOnly ? at === count - 1 : lead(stops, at) < 0) || ways.some((way) => way.from === at && way.to === -1));

  /** Every stop that can be reached from here, this one included. */
  const reach = (first: number, into: boolean[] = stops.map(() => false)): boolean[] => {
    const walk = [first];
    while (walk.length) {
      const at = walk.pop() as number;
      if (into[at]) continue;
      into[at] = true;
      walk.push(...next[at]);
    }
    return into;
  };
  const reached = count ? reach(0) : [];

  // Backwards from the ends: whoever is not found this way can never leave.
  const leaves = [...ends];
  for (let changed = true; changed; ) {
    changed = false;
    for (let at = 0; at < count; at += 1) {
      if (leaves[at] || !next[at].some((to) => leaves[to])) continue;
      leaves[at] = true;
      changed = true;
    }
  }

  const findings: Finding[] = [];
  // Of a branch that nobody gets to, only its first stop is named: one road there opens all of it.
  const opened = [...reached];
  for (const arrivals of [false, true]) {
    for (let at = 0; at < count; at += 1) {
      if (opened[at] || ways.some((way) => way.to === at && way.from !== at && !reached[way.from]) !== arrivals) continue;
      const behind = reach(at).filter((one, index) => one && !reached[index]).length - 1;
      reach(at, opened);
      // The nearest stop before it that people see and that has room for the marker.
      const before = stops.map((_, index) => index).filter((index) => index < at && reached[index]);
      findings.push({ kind: "lost", at, from: before.findLast((index) => stops[index].spots.length < full) ?? before[before.length - 1], more: behind });
    }
  }
  const bare = stops.map((_, at) => at).filter((at) => reached[at] && !stops[at].spots.length && at < count - 1);
  if (markersOnly) for (const at of bare) findings.push({ kind: "stuck", at });
  // Whoever cannot leave ends up in a circle. One way out of each circle is enough for all of them.
  const rounds = stops.map((_, at) => (leaves[at] || !next[at].length ? null : reach(at)));
  rounds.forEach((round, at) => {
    if (!round) return;
    const inside = stops.map((_, index) => index).filter((index) => round[index]);
    const door = inside.findLast((index) => stops[index].spots.length < full) ?? inside[inside.length - 1];
    if (door === at && inside.every((index) => rounds[index]?.[at])) findings.push({ kind: "circle", at });
  });
  // The only stop of a tour that has just begun leads on as soon as there is another one.
  for (const way of ways) if (way.pin >= 0 && way.to === way.from && stops[way.from].spots[way.pin].target) findings.push({ kind: "self", at: way.from, pin: way.pin });
  // No mistake, but worth a look. That is why it comes last.
  if (bare.length && !markersOnly) findings.push({ kind: "bare", at: bare[0], count: bare.length });

  let routes = 0;
  let longest = 0;
  let steps = 0;
  const seen = new Set<number>();
  const explore = (at: number) => {
    steps += 1;
    seen.add(at);
    if (ends[at]) {
      routes += 1;
      longest = Math.max(longest, seen.size);
    }
    for (const to of next[at]) if (!seen.has(to) && routes < enough && steps < 20_000) explore(to);
    seen.delete(at);
  };
  if (count) explore(0);
  return { reached, ends, findings, routes, more: routes >= enough || steps >= 20_000, longest };
}

/** A stop on the map. Columns run from left to right, lanes from top to bottom. */
export type Place = { at: number; column: number; lane: number };
export type Track = {
  from: number;
  to: number;
  /** The markers that lead this way, or [-1] for a stop that has none. */
  pins: number[];
  /** Leads back to an earlier column. */
  back: boolean;
  /** The lane the track runs in between the two stops. */
  lane: number;
};
export type Chart = { places: Place[]; tracks: Track[]; columns: number; lanes: number };

/**
 * Draws the tour like the map of a railway: every way leads to the right, the
 * main way is one straight line, forks leave it for a lane of their own and
 * come back to it. Only ways back run to the left.
 */
export function chart(stops: readonly Stop[]): Chart {
  const count = stops.length;
  if (!count) return { places: [], tracks: [], columns: 0, lanes: 0 };
  // Several markers that lead to the same stop share one track.
  const tracks: Track[] = [];
  for (const { from, to, pin } of waysOf(stops)) {
    if (to < 0 || to === from) continue;
    const same = tracks.find((track) => track.from === from && track.to === to);
    if (same) same.pins.push(pin);
    else tracks.push({ from, to, pins: [pin], back: false, lane: Number.NaN });
  }
  const outOf = stops.map((_, at) => tracks.filter((track) => track.from === at));

  // Depth first: a way to a stop that is still being visited leads back.
  const state = stops.map(() => 0);
  let order: number[] = [];
  const visit = (at: number) => {
    state[at] = 1;
    for (const track of outOf[at]) {
      if (state[track.to] === 1) track.back = true;
      else if (!state[track.to]) visit(track.to);
    }
    state[at] = 2;
    order.unshift(at);
  };
  visit(0);
  const found = order;
  // Whoever cannot be reached comes in groups, those first that nothing leads to at all.
  const groups: number[][] = [];
  for (const arrivals of [false, true]) {
    for (let at = 0; at < count; at += 1) {
      if (state[at] || tracks.some((track) => track.to === at) !== arrivals) continue;
      order = [];
      visit(at);
      groups.push(order);
    }
  }

  // Each stop goes one column further than the furthest one that leads to it.
  const column = stops.map(() => 0);
  const spread = (list: readonly number[]) => {
    for (const at of list) for (const track of outOf[at]) if (!track.back && list.includes(track.to)) column[track.to] = Math.max(column[track.to], column[at] + 1);
  };

  // Which stretches of a lane are taken, in parts of a column.
  const taken = new Map<number, [number, number][]>();
  const isFree = (lane: number, from: number, to: number) => (taken.get(lane) ?? []).every(([start, end]) => to <= start || from >= end);
  const occupy = (lane: number, from: number, to: number) => taken.set(lane, [...(taken.get(lane) ?? []), [from, to]]);
  const nearest = (around: number, from: number, to: number) => {
    for (let away = 1; ; away += 1) for (const lane of [around + away, around - away]) if (isFree(lane, from, to)) return lane;
  };

  const lane = stops.map(() => Number.NaN);
  const isPlaced = (at: number) => !Number.isNaN(lane[at]);
  const mainWay = (at: number) => outOf[at].find((track) => track.to === lead(stops, at) && !track.back);
  /** The stops from here along the main way, until one that already has its place. */
  const chain = (first: number) => {
    const list = [first];
    for (let way = mainWay(first); way && !isPlaced(way.to); way = mainWay(way.to)) list.push(way.to);
    return list;
  };
  /** Gives a chain its lane, and the tracks between its stops with it. */
  const settle = (list: readonly number[], on: number, from: number, to: number) => {
    for (const at of list) lane[at] = on;
    for (const at of list) {
      const way = mainWay(at);
      if (way) way.lane = on;
    }
    occupy(on, from, to);
  };
  /** Where the lane of a chain is free again: at the stop it joins, or after its last one. */
  const until = (list: readonly number[]) => {
    const last = list[list.length - 1];
    const way = mainWay(last);
    return way && column[way.to] > column[last] ? column[way.to] - 0.4 : column[last] + 0.5;
  };
  const branch = (queue: number[]) => {
    for (const at of queue) {
      for (const track of outOf[at]) {
        if (isPlaced(track.to) || track.back) continue;
        const list = chain(track.to);
        const [start, end] = [column[at] + 0.4, until(list)];
        const on = nearest(lane[at], start, end);
        settle(list, on, start, end);
        track.lane = on;
        // Growing the list while walking it: the new stops may fork as well.
        queue.push(...list);
      }
    }
  };

  spread(found);
  const main = chain(0);
  settle(main, 0, -0.5, until(main));
  branch([...main]);
  for (const group of groups) {
    spread(group);
    // When the group leads into the tour, it stands just before that place.
    const gaps = group.flatMap((at) => outOf[at].filter((track) => !group.includes(track.to) && isPlaced(track.to)).map((track) => column[track.to] - column[at] - 1));
    const shift = Math.max(0, gaps.length ? Math.min(...gaps) : 0);
    for (const at of group) column[at] += shift;
    const below = Math.max(...taken.keys()) + 1;
    const list = chain(group[0]);
    settle(list, below, column[group[0]] - 0.5, until(list));
    branch([...list]);
  }

  // The rest are short cuts and ways back. They run where nothing else does.
  for (const track of tracks) {
    const [from, to] = [column[track.from], column[track.to]];
    if (to <= from) track.back = true;
    if (!Number.isNaN(track.lane)) continue;
    const [a, b] = [lane[track.from], lane[track.to]];
    // Neighbours need no lane in between: the line turns right where it leaves.
    if (to === from + 1) {
      track.lane = a;
      continue;
    }
    const [start, end] = track.back ? [to - 0.45, from + 0.45] : [from + 0.4, to - 0.4];
    track.lane = !track.back && a !== b && isFree(a, start, end) ? a : !track.back && a !== b && isFree(b, start, end) ? b : nearest(a, start, end);
    occupy(track.lane, start, end);
  }

  const lanes = [...lane, ...tracks.map((track) => track.lane)];
  const top = Math.min(...lanes);
  return {
    places: stops.map((_, at) => ({ at, column: column[at], lane: lane[at] - top })),
    tracks: tracks.map((track) => ({ ...track, lane: track.lane - top })),
    columns: Math.max(...column) + 1,
    lanes: Math.max(...lanes) - top + 1,
  };
}
