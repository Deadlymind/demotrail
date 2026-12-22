import { describe, expect, it } from "vitest";
import { arrange, camera, depart, ease, ink, isLong, makeStage, moment, outline, pace, passage, place, signRoom, travel } from "./stage";

const stop = { w: 1200, h: 750, spots: [{ x: 90, y: 50 }] };
const scene = { width: 1000, height: 600, stop, look: "signpost", frame: "Browser", zoom: 1.4, signW: 300, signH: 160 };

describe("camera", () => {
  it("never shows anything beside the picture", () => {
    for (const at of [0, 0.3, 1]) {
      const view = camera(600, 400, { w: 1200, h: 800 }, 0.75, at, at);
      expect(view.x).toBeLessThanOrEqual(0);
      expect(view.x + 1200 * 0.75).toBeGreaterThanOrEqual(600);
      expect(view.y + 800 * 0.75).toBeGreaterThanOrEqual(400);
    }
  });
  it("puts a small picture in the middle", () => {
    expect(camera(600, 400, { w: 100, h: 100 }, 1, 0, 0)).toMatchObject({ x: 250, y: 150 });
  });
});

describe("the sign", () => {
  it("stands beside its marker, points at it and stays in the room", () => {
    for (const x of [5, 50, 95]) {
      const layout = arrange({ ...scene, stop: { ...stop, spots: [{ x, y: 60 }] } });
      const { stand, points } = layout;
      if (!stand) throw new Error("no sign");
      expect(["left", "right"]).toContain(stand.side);
      expect(stand.left).toBeGreaterThanOrEqual(0);
      expect(stand.left + scene.signW).toBeLessThanOrEqual(scene.width);
      expect(stand.left > points[0].x || stand.left + scene.signW < points[0].x).toBe(true);
      expect(stand.top + stand.tip).toBeCloseTo(points[0].y, 0);
    }
  });
  it("covers none of several markers", () => {
    const markers = [
      { x: 200, y: 200 },
      { x: 500, y: 320 },
      { x: 800, y: 200 },
    ];
    const { left, top } = place({ left: 0, top: 0, right: 1000, bottom: 600 }, { left: 100, top: 50, right: 900, bottom: 550 }, markers, 260, 120, 40);
    for (const { x, y } of markers) expect(x > left && x < left + 260 && y > top && y < top + 120).toBe(false);
  });
  it("stands right beside a slim picture on a wide screen", () => {
    const { stand, left, right } = arrange({ ...scene, width: 1800, frame: "Phone", stop: { w: 390, h: 844, spots: [] } });
    if (!stand) throw new Error("no sign");
    const gap = Math.min(Math.abs(left - stand.left - scene.signW), Math.abs(stand.left - right));
    expect(gap).toBeLessThan(40);
  });
  it("is a caption at the lower edge when there is no marker and no room beside the picture", () => {
    const { stand, top, bottom } = arrange({ ...scene, stop: { ...stop, spots: [] } });
    if (!stand) throw new Error("no sign");
    expect(stand.side).toBe("none");
    expect(stand.top).toBeGreaterThan(top + (bottom - top) / 2);
  });
  it("goes below the picture on a phone", () => {
    const layout = arrange({ ...scene, width: 390, height: 600, signW: 390 });
    expect(signRoom(390, "signpost")).toBe(390);
    expect(layout.narrow && layout.cropped).toBe(true);
    expect(layout.stand?.top).toBeGreaterThan(layout.bottom);
    const whole = arrange({ ...scene, width: 390, height: 600, signW: 390, whole: true });
    expect(whole.w).toBeCloseTo(388, 0);
    expect(whole.h / whole.w).toBeCloseTo(750 / 1200, 2);
  });
  it("is a closed shape in every look and on every side", () => {
    for (const look of ["signpost", "callout", "bubble", "subtitles"]) for (const side of ["none", "left", "right", "top", "bottom"] as const) expect(outline(look, side, 200, 100, 50).shape).toMatch(/^M[-\d. ]+Q.*Z$/);
  });
});

describe("a long page", () => {
  const page = { w: 900, h: 4200, spots: [{ x: 50, y: 70 }] };
  it("is shown in its width around the marker, not as a thread", () => {
    expect(isLong(page) && !isLong(stop) && !isLong({ w: 1170, h: 2532 })).toBe(true);
    const layout = arrange({ ...scene, stop: page, zoom: 1 });
    expect(layout.cropped).toBe(true);
    expect(layout.w).toBeGreaterThan(800);
    expect(layout.points[0].y).toBeGreaterThan(layout.top);
    expect(layout.points[0].y).toBeLessThan(layout.bottom);
    // The button for the whole picture still shows all of it.
    const whole = arrange({ ...scene, stop: page, zoom: 1, whole: true });
    expect(whole.h).toBeCloseTo(whole.w * (4200 / 900), 0);
    expect(whole.h).toBeLessThanOrEqual(scene.height);
  });
  it("fills the screen of a phone, and a phone frame keeps the shape of a phone", () => {
    expect(arrange({ ...scene, width: 390, height: 640, signW: 390, stop: page }).w).toBeGreaterThan(380);
    const framed = arrange({ ...scene, frame: "Phone", stop: page });
    expect(framed.w / framed.h).toBeLessThan(0.6);
  });
  it("stays far enough away to show several markers", () => {
    const { points, top, bottom } = arrange({ ...scene, stop: { ...page, spots: [{ x: 40, y: 20 }, { x: 60, y: 60 }] } });
    for (const { y } of points) expect(y > top && y < bottom).toBe(true);
  });
  it("starts at its top and moves to the marker", () => {
    const layout = arrange({ ...scene, stop: page });
    const from = depart({ view: { x: 0, y: 0, scale: 1 }, w: 1200, h: 750 }, page, layout);
    expect(from.y).toBe(0);
    expect(from.scale).toBe(layout.to.scale);
    expect(layout.to.y).toBeLessThan(-1000);
  });
});

describe("the camera between two pictures", () => {
  const { w, h, to } = arrange(scene);
  it("goes on from where it was, also when the next picture has twice the pixels", () => {
    const view = { x: -20, y: -10, scale: 0.8 };
    expect(depart({ view, w: 1200, h: 750 }, stop, { w, h, to })).toEqual(view);
    expect(depart({ view, w: 600, h: 375 }, stop, { w, h, to })).toEqual({ ...view, scale: 0.4 });
  });
  it("begins with a full window when the shape is another one", () => {
    const from = depart({ view: { x: -300, y: -900, scale: 2 }, w: 390, h: 844 }, stop, { w, h, to });
    expect(from.x).toBeLessThanOrEqual(0);
    expect(from.x + stop.w * from.scale).toBeGreaterThanOrEqual(w - 0.01);
    expect(from.y + stop.h * from.scale).toBeGreaterThanOrEqual(h - 0.01);
  });
});

describe("the way to the next stop", () => {
  it("starts and ends gently", () => {
    expect([ease(-1), ease(0), ease(0.5), ease(1), ease(2)]).toEqual([0, 0, 0.5, 1, 1]);
  });
  it("arrives exactly at the marker", () => {
    expect(travel(10, 20, 300, 200, 0)).toEqual({ x: 10, y: 20 });
    const end = travel(10, 20, 300, 200, 1);
    expect([end.x, end.y].map(Math.round)).toEqual([300, 200]);
  });
  it("shows the sign only when the pointer has arrived, and everything at the end", () => {
    expect(moment(700)).toMatchObject({ swap: 1, sign: 0 });
    expect(Object.values(moment(passage))).toEqual([1, 1, 1, 1, 1, 1]);
  });
  it("leaves time to read", () => {
    expect(pace("Two words", 4)).toBe(4);
    expect(pace("word ".repeat(40), 4)).toBeGreaterThan(10);
    expect(pace("水をやってください。葉が元気になります。毎週木曜日に確認しましょう。土が乾いているか見ます。", 2)).toBeGreaterThan(4);
    expect(pace("word ".repeat(4000), 4)).toBe(40);
  });
});

it("chooses letters that can be read on the colour below them", () => {
  expect(ink("#0b4fc4")).toBe("#ffffff");
  expect(ink("#ffc400")).toBe("#0a1b3d");
  expect(ink("#ffffff")).toBe("#0a1b3d");
});

it("works as a piece of text, the way an exported tour carries it", () => {
  const copy = new Function(`return (${makeStage})()`)() as ReturnType<typeof makeStage>;
  expect(copy.arrange(scene)).toEqual(arrange(scene));
});
