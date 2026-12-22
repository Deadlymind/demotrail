import { describe, expect, it } from "vitest";
import { clinicTrail } from "@/samples/clinic";
import { thirstyTrail } from "@/samples/thirsty";
import { bend, planMap } from "./map";
import { ahead, caption, chart, goal, lead, makeWays, survey } from "./ways";

/** Stops with the ids 1, 2, 3 …, each with the targets of its markers. */
const tour = (...list: string[][]) => list.map((targets, at) => ({ id: String(at + 1), spots: targets.map((target) => ({ target })) }));

describe("ways", () => {
  it("lead to the next stop, back to the start, to a stop by name, to the end or out of the tour", () => {
    const stops = tour([""], ["1"], [""]);
    expect([goal(stops, 0, ""), goal(stops, 2, ""), goal(stops, 0, "3"), goal(stops, 0, "#end"), goal(stops, 0, "https://example.com")]).toEqual([1, 0, 2, -1, -2]);
  });
  it("take the first marker as the main way, but no web address and no marker to itself", () => {
    expect(lead(tour(["https://example.com", "1", "3"], [], []), 0)).toBe(2);
    expect(lead(tour([], [], []), 1)).toBe(2);
    expect(lead(tour([], [], ["1"]), 2)).toBe(-1);
  });
  it("never run in circles", () => {
    expect(ahead(tour(["2"], ["3"], ["2"]), 0)).toEqual([0, 1, 2]);
  });
  it("are named by the words of the marker, or by where it leads", () => {
    const says = { goTo: "Go to {title}", stop: "Stop {number}", arrived: "You have arrived" };
    const stops = [
      { id: "a", title: "First", spots: [] },
      { id: "b", title: "", spots: [] },
      { id: "c", title: "Costs $& more", spots: [] },
    ];
    const say = (at: number, target: string, label = "") => caption(stops, at, { label, target }, says);
    expect(say(0, "", "Mine")).toBe("Mine");
    expect(say(0, "")).toBe("Go to Stop 2");
    expect(say(0, "c")).toBe("Go to Costs $& more");
    expect(say(2, "")).toBe("Go to First");
    expect(say(0, "#end")).toBe("You have arrived");
    expect(say(0, "https://example.com/help")).toBe("example.com/help");
  });
  it("work as a piece of text, the way an exported tour carries them", () => {
    const copy = new Function(`return (${makeWays})()`)() as ReturnType<typeof makeWays>;
    expect(copy.ahead(tour(["3"], [], []), 0)).toEqual([0, 2]);
  });
});

describe("survey", () => {
  it("finds nothing wrong with the samples", () => {
    for (const trail of [thirstyTrail(), clinicTrail()]) expect(survey(trail.screens).findings).toEqual([]);
  });
  it("counts the ways and the longest of them", () => {
    expect(survey(tour(["2", "3"], ["4"], [""], []))).toMatchObject({ routes: 2, longest: 3, more: false });
  });
  it("finds stops nobody gets to", () => {
    const { reached, findings } = survey(tour(["3"], ["3"], []));
    expect(reached).toEqual([true, false, true]);
    expect(findings).toEqual([{ kind: "lost", at: 1, from: 0, more: 0 }]);
  });
  it("names only the first stop of a branch that nobody gets to", () => {
    // 2 leads to 3 and 4, and nothing leads to 2.
    expect(survey(tour(["5"], ["3", "4"], ["5"], ["5"], [])).findings).toEqual([{ kind: "lost", at: 1, from: 0, more: 2 }]);
    // Two branches, and one that runs in a circle where no stop comes first.
    const { findings } = survey(tour(["6"], ["6"], ["6"], ["5"], ["4", "6"], []));
    expect(findings.map(({ kind, at }) => `${kind} ${at}`)).toEqual(["lost 1", "lost 2", "lost 3"]);
  });
  it("finds a circle without a way out, and names it once", () => {
    const { findings, routes } = survey(tour(["2"], ["3"], ["2"]));
    expect(routes).toBe(0);
    expect(findings).toEqual([{ kind: "circle", at: 2 }]);
  });
  it("finds a marker to its own stop, and says once how many stops have none", () => {
    expect(survey(tour(["1", "2"], [], [], [])).findings).toEqual([
      { kind: "self", at: 0, pin: 0 },
      { kind: "bare", at: 1, count: 2 },
    ]);
    // A tour that has just begun: its only marker leads on as soon as there is another stop.
    expect(survey(tour([""])).findings).toEqual([]);
  });
  it("knows that Next goes on where the only marker is a link", () => {
    const { reached, findings, routes } = survey(tour(["https://example.com"], [""], []));
    expect(reached).toEqual([true, true, true]);
    expect([findings, routes]).toEqual([[], 1]);
    expect(chart(tour(["https://example.com"], [""], [])).tracks).toHaveLength(2);
  });
  it("calls a stop without markers a dead end for those who follow markers only", () => {
    const { findings } = survey(tour([""], [], []), true);
    expect(findings).toEqual([
      { kind: "lost", at: 2, from: 1, more: 0 },
      { kind: "stuck", at: 1 },
    ]);
  });
  it("gives up counting in a tour with endless ways", () => {
    const all = Array.from({ length: 14 }, (_, at) => String(at + 1));
    expect(survey(tour(...all.map(() => all))).more).toBe(true);
  });
});

describe("the map", () => {
  const tours = { line: tour([""], [""], [""], []), clinic: clinicTrail().screens, circle: tour(["2"], ["3"], ["1", "2"]), parts: tour([""], [], ["4"], ["2"], ["5"]) };
  it.each(Object.entries(tours))("gives every stop of the %s a place of its own and leads to the right", (_, stops) => {
    const { places, tracks } = chart(stops);
    expect(new Set(places.map(({ column, lane }) => `${column} ${lane}`)).size).toBe(stops.length);
    for (const track of tracks) if (!track.back) expect(places[track.to].column).toBeGreaterThan(places[track.from].column);
  });
  it("draws a tour without forks as one straight line", () => {
    expect(chart(tours.line)).toMatchObject({ lanes: 1, columns: 4 });
  });
  it("keeps the knobs of the lines apart, and inside", () => {
    const sizes = { column: 192, lane: 156, slim: 46, plateW: 128, plateH: 86, edge: 38, apart: 13, round: 18 };
    for (const stops of Object.values(tours)) {
      const plan = planMap(chart(stops), sizes, false);
      plan.lines.forEach(({ middle }, at) => {
        expect(middle.x).toBeGreaterThan(0);
        expect(middle.x).toBeLessThan(plan.width);
        for (const other of plan.lines.slice(at + 1)) expect(Math.hypot(other.middle.x - middle.x, other.middle.y - middle.y)).toBeGreaterThanOrEqual(43);
      });
      const mirrored = planMap(chart(stops), sizes, true);
      expect(mirrored.stops.map(({ x }) => Math.round(plan.width - x))).toEqual(plan.stops.map(({ x }) => Math.round(x)));
    }
  });
  it("goes on in the next row when it is longer than its room", () => {
    const sizes = { column: 48, lane: 44, slim: 16, plateW: 30, plateH: 30, edge: 22, apart: 7, round: 9 };
    const many = tour(...Array.from({ length: 40 }, () => []));
    const forks = tour(...Array.from({ length: 40 }, (_, at) => (at === 11 ? ["", "20"] : at === 30 ? ["", "5"] : [""])));
    for (const flip of [false, true]) {
      const { stops, height } = planMap(chart(many), sizes, flip, 13);
      // Read like a text: row by row, and in every row in the direction of the language.
      const read = [...stops].sort((one, other) => one.y - other.y || (flip ? other.x - one.x : one.x - other.x)).map(({ at }) => at);
      expect(read).toEqual(many.map((_, at) => at));
      expect(new Set(stops.map(({ y }) => y)).size).toBe(4);
      expect(height).toBe(4 * sizes.lane + 2 * sizes.edge);
    }
    for (const stops of [...Object.values(tours), many, forks]) {
      for (const perRow of [3, 7, 13]) {
        const plan = planMap(chart(stops), sizes, false, perRow);
        expect(new Set(plan.stops.map(({ x, y }) => `${x} ${y}`)).size).toBe(stops.length);
        const corners = plan.lines.flatMap(({ path }) => [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]));
        for (const [x, y] of [...corners, ...plan.stops.map(({ x, y }) => [x, y])]) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(plan.width);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(plan.height);
        }
      }
    }
  });
  it("rounds corners without leaving the line", () => {
    expect(bend([[0, 0], [100, 0], [100, 100]], 10)).toMatch(/^M0 0.*L?100 100$/);
  });
});
