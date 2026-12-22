import { describe, expect, it } from "vitest";
import { openRoad, repair } from "./repair";
import { fresh, limits, newScreen, type Trail, theEnd } from "./trail";
import { isFault, lead, survey } from "./ways";

/** Stops with the ids 1, 2, 3 …, each with the targets of its markers. */
const tour = (...list: string[][]): Trail => ({ ...fresh, title: "", screens: list.map((targets, at) => ({ ...newScreen("data:,", "", String(at + 1)), spots: targets.map((target, index) => ({ x: 10 + index, y: 10, label: "", target })) })) });
const targets = (trail: Trail) => trail.screens.map(({ spots }) => spots.map(({ target }) => target));
const faults = (trail: Trail) => survey(trail.screens).findings.filter(isFault);

/** The same numbers in every run. */
function dice(seed: number) {
  let state = seed;
  return (sides: number) => {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 1) >>> 0;
    return state % sides;
  };
}

describe("a repair", () => {
  it("opens a road to a stop nobody gets to, and keeps the one that is there", () => {
    const made = repair(tour(["3"], [], []), { kind: "lost", at: 1, from: 0, more: 0 }, "Finish");
    expect(targets(made)).toEqual([["3", "2"], [], []]);
  });
  it("gives the Next button a marker first, or its road would be gone", () => {
    expect(targets(openRoad(tour([], [], []), 0, { label: "", target: "3" }))).toEqual([["", "3"], [], []]);
    expect(targets(openRoad(tour(["https://example.com"], [], []), 0, { label: "", target: "3" }))).toEqual([["https://example.com", "", "3"], [], []]);
    // A road to the next stop is that marker already, and after the last stop nothing comes.
    expect(targets(openRoad(tour([], [], []), 0, { label: "", target: "2" }))).toEqual([["2"], [], []]);
    expect(targets(openRoad(tour([], [], []), 2, { label: "", target: "1" }))).toEqual([[], [], ["1"]]);
  });
  it("lets people out of a circle", () => {
    const circle = tour(["2"], ["3"], ["2"]);
    const made = repair(circle, faults(circle)[0], "Finish");
    expect(made.screens[2].spots[1]).toMatchObject({ label: "Finish", target: theEnd });
    expect(survey(made.screens).findings).toEqual([]);
  });
  it("turns a marker that leads nowhere to where the Next button leads", () => {
    expect(targets(repair(tour(["1"], ["2"]), { kind: "self", at: 0, pin: 0 }, ""))).toEqual([[""], ["2"]]);
    expect(targets(repair(tour(["1"], ["2"]), { kind: "self", at: 1, pin: 0 }, ""))).toEqual([["1"], [theEnd]]);
    expect(targets(repair(tour(["1", "3"], [], []), { kind: "self", at: 0, pin: 0 }, ""))).toEqual([["3", "3"], [], []]);
  });
  it("shortens the list every time, in any tour, and takes no road away", () => {
    let repairs = 0;
    for (let seed = 1; seed <= 400; seed += 1) {
      const roll = dice(seed);
      const count = 1 + roll(9);
      let trail = tour(...Array.from({ length: count }, () => Array.from({ length: [0, 0, 1, 1, 1, 2, 3][roll(7)] }, () => ["", theEnd, "https://example.com", ...Array.from({ length: 5 }, () => String(1 + roll(count)))][roll(8)])));
      for (let open = faults(trail); open.length; open = faults(trail)) {
        const finding = open[roll(open.length)];
        const before = trail;
        trail = repair(trail, finding, "Finish");
        const text = `${JSON.stringify(targets(before))}, ${JSON.stringify(finding)}`;
        expect(faults(trail).length, text).toBeLessThan(open.length);
        const [then, now] = [survey(before.screens).reached, survey(trail.screens).reached];
        expect(then.every((one, at) => !one || now[at]), text).toBe(true);
        // "Next" still goes where it went.
        expect(before.screens.map((_, at) => lead(before.screens, at)), text).toEqual(trail.screens.map((_, at) => lead(trail.screens, at)));
        repairs += 1;
      }
    }
    expect(repairs).toBeGreaterThan(300);
  });
  it("leaves alone a stop that has no room for another marker", () => {
    const crowded = tour([""], Array.from({ length: limits.spots }, () => "4"), [], []);
    expect(faults(crowded)).toEqual([{ kind: "lost", at: 2, from: 0, more: 0 }]);
    expect(faults(repair(crowded, faults(crowded)[0], ""))).toEqual([]);
  });
});
