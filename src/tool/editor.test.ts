import { describe, expect, it } from "vitest";
import { initial, record, travel } from "./history";
import { demo, duplicate, generate, removeScreen, validate } from "./trail";

describe("Tour history", () => {
  it("groups continuous edits and restores the right screen and hotspot", () => {
    const start = initial(demo(), true);
    const withX = (x: number) => ({ ...start.current, at: 1, pin: 0, trail: { ...start.current.trail, title: String(x) } });
    const h = record(record(start, withX(2), "title"), withX(3), "title");
    expect(h.past).toHaveLength(1);
    const undo = travel(h);
    expect(undo.current).toEqual(start.current);
    expect(travel(undo, true).current).toEqual(withX(3));
    expect(record(undo, withX(4)).future).toHaveLength(0);
  });
  it("limits undo to 60 changes and handles both ends", () => {
    let history = initial(demo());
    expect(travel(history)).toBe(history);
    expect(travel(history, true)).toBe(history);
    for (let i = 0; i < 75; i++) history = record(history, history.current);
    expect(history.past).toHaveLength(60);
  });
});

describe("Screenshot editing", () => {
  it("duplicates a screen with independent hotspots and correct self and external links", () => {
    const original = demo();
    original.screens[0].spots = ["1", "2", ""].map(target => ({ x: 8, y: 15, target, label: "Visit" }));
    const next = duplicate(original, 0, "copy");
    expect(validate(next).screens.map(s => s.id)).toEqual(["1", "copy", "2", "3"]);
    expect(next.screens[1].spots.map(p => p.target)).toEqual(["copy", "2", ""]);
    next.screens[1].spots[0].label = "Different";
    expect(original.screens[0].spots[0].label).toBe("Visit");
    expect(removeScreen(next, "1").screens[0].spots[0].target).toBe("copy");
  });
  it("rejects duplication past the screen cap", () => {
    const t = demo();
    t.screens = Array(50).fill(t.screens[0]);
    expect(() => duplicate(t, 0, "extra")).toThrow(/50/);
    expect(t.screens.length).toBe(50);
  });
});

describe("Project portability", () => {
  it("strips unknown data from every level before embedding project content", () => {
    const t = demo();
    for (const item of [t, t.screens[0], t.screens[0].spots[0]]) Object.assign(item, { extra: "local-only" });
    expect(JSON.stringify(validate(t))).not.toContain("local-only");
    expect(generate(t)).not.toContain("local-only");
  });
  it("rejects malformed images independently of bad links", () => {
    const t = demo();
    t.screens[1].src = "https://example.invalid";
    expect(() => generate(t)).toThrow(/screen data/);
  });
  it("accepts legacy files with a four-second default and respects custom playback", () => {
    expect(generate(demo())).toContain("},4000)");
    expect(generate({ ...demo(), delay: 9 })).toContain("},9000)");
  });
  it.each([0, 1, 2.8, 16, "5", null])("rejects unsupported delays %s", (delay) => {
    expect(() => validate({ ...demo(), delay })).toThrow();
  });
  it("rejects duplicate identifiers, invalid accent types, and out-of-bounds coordinates", () => {
    const t = demo();
    expect(() => validate({ ...t, accent: [t.accent] })).toThrow();
    expect(() => validate({ ...t, screens: [t.screens[0], t.screens[0]] })).toThrow();
    t.screens[1].spots[0].x = Infinity;
    expect(() => validate(t)).toThrow(/hotspot/);
  });
});
