import { describe, expect, it } from "vitest";
import { clinicTrail } from "@/samples/clinic";
import { thirstyTrail } from "@/samples/thirsty";
import { addCover, addScreens, addSpot, coverAt, coverEverywhere, cut, duplicateScreen, fitCover, freePlace, moveScreen, newScreen, onPicture, projectText, readProject, removeScreen, setScreen, toAddress, type Trail, validate } from "./trail";

const picture = "data:image/png;base64,iVBORw0KGgo=";
const small = (): Trail => ({
  ...thirstyTrail(),
  screens: ["a", "b", "c"].map((id, at) => ({ ...newScreen(picture, id.toUpperCase(), id), spots: [{ x: 10 + at, y: 20, label: "", target: "" }] })),
});
/** A tour as the first version of the app saved it. */
const old = { title: "Old", accent: "#7c5cff", frame: "Browser", screens: [{ id: "1", src: picture, title: "One", note: "", spots: [{ x: 5, y: 6, label: "Go", target: "" }] }] };

describe("project files", () => {
  it("come back exactly as they were saved", () => {
    for (const trail of [thirstyTrail(), clinicTrail()]) {
      const read = readProject(projectText(trail));
      expect(read.screens.map(({ covers: _, ...screen }) => screen)).toEqual(trail.screens.map(({ covers: _, ...screen }) => screen));
      expect(read).toMatchObject({ title: trail.title, look: trail.look, zoom: trail.zoom, sign: trail.sign });
    }
  });
  it("from the first version keep the look they had", () => {
    expect(validate(old)).toMatchObject({ look: "bubble", zoom: 1, dim: 0, pointer: false, letters: false, delay: 4, accent: "#7c5cff" });
    expect(validate({ ...old, delay: 9 }).delay).toBe(9);
    expect(validate(old).screens[0]).toMatchObject({ talk: "", zoom: null, covers: [] });
  });
  it("lose everything the app does not know", () => {
    const trail = small();
    for (const part of [trail, trail.screens[0], trail.screens[0].spots[0]]) Object.assign(part, { extra: "only here" });
    expect(JSON.stringify(validate(trail))).not.toContain("only here");
  });
  it("are refused when a picture lives somewhere else", () => {
    for (const src of ["https://example.com/a.png", "data:text/html;base64,PGI+", "javascript:alert(1)"]) expect(() => validate(setScreen(small(), 1, { src }))).toThrow(/Stop/);
  });
  it("are refused when a marker leads nowhere", () => {
    const lost = small();
    lost.screens[0].spots[0].target = "z";
    expect(() => validate(lost)).toThrow(/marker/);
  });
  it("are refused rather than opened without a cover that cannot be read", () => {
    const trail = setScreen(small(), 0, { covers: [{ x: 1, y: 1, w: 5, h: Number.NaN, kind: "solid" }] });
    expect(() => validate(trail)).toThrow(/Stop/);
  });
  it.each([0, 1, 2.8, 16, "5", null])("are refused with the delay %s", (delay) => {
    expect(() => validate({ ...small(), delay })).toThrow();
  });
  it("are refused when they are no project at all", () => {
    expect(() => readProject("{")).toThrow(/JSON/);
    for (const value of [null, [], {}, { ...small(), screens: [] }, { ...small(), accent: ["#ffffff"] }, { ...small(), accent: "red" }]) expect(() => validate(value)).toThrow();
    const [first] = small().screens;
    expect(() => validate({ ...small(), screens: [first, first] })).toThrow(/same number/);
  });
});

describe("changing a tour", () => {
  it("sends markers of a deleted stop to the next one", () => {
    const trail = small();
    trail.screens[2].spots[0].target = "a";
    const next = removeScreen(trail, "a");
    expect(next.screens.map((screen) => screen.id)).toEqual(["b", "c"]);
    expect(next.screens[1].spots[0].target).toBe("");
    expect(validate(next)).toBeTruthy();
  });
  it("gives a copy its own markers, and a marker to itself follows the copy", () => {
    const trail = small();
    trail.screens[0].spots = ["a", "b", ""].map((target) => ({ x: 1, y: 1, label: "", target }));
    const next = duplicateScreen(trail, 0, "A copy", "a2");
    expect(next.screens.map((screen) => screen.id)).toEqual(["a", "a2", "b", "c"]);
    expect(next.screens[1].spots.map((spot) => spot.target)).toEqual(["a2", "b", ""]);
    expect(trail.screens).toHaveLength(3);
  });
  it("stops at fifty stops, thirty markers and thirty covers", () => {
    const many = { ...small(), screens: Array.from({ length: 50 }, (_, index) => newScreen(picture, "", String(index))) };
    expect(() => duplicateScreen(many, 0, "one more")).toThrow(/50/);
    expect(() => addScreens(many, [newScreen(picture, "")])).toThrow(/50/);
    let trail = small();
    for (let count = trail.screens[0].spots.length; count < 30; count += 1) trail = addSpot(trail, 0, { x: 1, y: 1, label: "", target: "" });
    expect(() => addSpot(trail, 0, { x: 1, y: 1, label: "", target: "" })).toThrow(/30/);
    for (let count = 0; count < 30; count += 1) trail = addCover(trail, 0, { x: 1, y: 1, w: 9, h: 9, kind: "blur" });
    expect(() => addCover(trail, 0, { x: 1, y: 1, w: 9, h: 9, kind: "blur" })).toThrow(/30/);
  });
  it("moves a stop and leaves the tour alone when nothing moves", () => {
    const trail = small();
    expect(moveScreen(trail, 0, 9).screens.map((screen) => screen.id)).toEqual(["b", "c", "a"]);
    expect(moveScreen(trail, 0, -3)).toBe(trail);
  });
  it("puts a cover on every stop once", () => {
    const cover = { x: 5, y: 5, w: 20, h: 5, kind: "solid" } as const;
    const twice = coverEverywhere(coverEverywhere(addCover(small(), 1, cover), cover), cover);
    expect(twice.screens.map((screen) => screen.covers.length)).toEqual([1, 1, 1]);
  });
  it("keeps markers and covers on the picture", () => {
    expect(onPicture(-20, 140)).toEqual({ x: 0.5, y: 99.5 });
    expect(fitCover({ x: 95, y: -4, w: 30, h: 0 })).toEqual({ x: 70, y: 0, w: 30, h: 0.2 });
  });
  it("puts down covers as flat as a line of text, one below the other", () => {
    for (const size of [{ w: 1600, h: 1000 }, { w: 1170, h: 2532 }, { w: 900, h: 8000 }]) {
      const first = coverAt(50, 40, size, "solid");
      expect(((first.w / 100) * size.w) / ((first.h / 100) * size.h)).toBeCloseTo(5.33, 0);
      expect(first.y + first.h / 2).toBeCloseTo(40, 1);
      const second = coverAt(50, 40, size, "solid", [first]);
      expect(second.y).toBeGreaterThan(first.y + first.h);
    }
  });
  it("finds a place that no marker takes", () => {
    const taken = [{ x: 50, y: 50 }];
    for (let count = 0; count < 12; count += 1) taken.push(freePlace(taken));
    expect(new Set(taken.map(({ x, y }) => `${x} ${y}`)).size).toBe(taken.length);
  });
  it("puts a new marker where a long page is being looked at", () => {
    const taken: { x: number; y: number }[] = [];
    for (let count = 0; count < 5; count += 1) taken.push(freePlace(taken, { y: 82, high: 10 }));
    for (const { y } of taken) expect(Math.abs(y - 82)).toBeLessThan(5);
    expect(new Set(taken.map(({ x }) => x)).size).toBe(5);
  });
});

describe("texts and addresses", () => {
  it("never cuts a character in half", () => {
    expect(cut("ab🌿", 3)).toBe("ab");
    expect(cut("ab🌿", 4)).toBe("ab🌿");
  });
  it.each([
    ["example.com/help", "https://example.com/help"],
    [" https://example.com ", "https://example.com"],
    ["nora@example.com", "mailto:nora@example.com"],
    ["tel:+442079460318", "tel:+442079460318"],
    ["localhost", ""],
    ["two words.com", ""],
    ["javascript:alert(1)", ""],
    ["", ""],
  ])("reads %s as %s", (typed, address) => {
    expect(toAddress(typed)).toBe(address);
  });
});
