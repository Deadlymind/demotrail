import { describe, expect, it } from "vitest";
import { arrange, camera, depart, distance, ease, ink, isLong, isNarrow, makeStage, moment, outline, pace, passage, runsRight, signRoom, travel, wordsOf } from "./stage";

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
  /** The sign as a text of about this length would make it: as wide as it may be, and higher when it is slim. */
  const written = (plan: Parameters<typeof arrange>[0]) => {
    const signW = Math.min(signRoom(plan), 320);
    const layout = arrange({ ...plan, signW, signH: 150 + (320 - signW) * 0.6 });
    const { stand } = layout;
    if (!stand) throw new Error("no sign");
    return { ...layout, stand, box: { left: stand.left, top: stand.top, right: stand.left + signW, bottom: stand.top + layout.signH } };
  };
  const everywhere = [640, 760, 1024, 1280, 1440, 1920].flatMap((width) => [420, 560, 760, 900].flatMap((height) => [stop, { w: 1600, h: 900 }, { w: 390, h: 844 }, { w: 900, h: 4200 }].flatMap((shape) => ["signpost", "bubble", "callout"].flatMap((look) => [5, 30, 50, 95].flatMap((x) => [4, 50, 96].flatMap((y) => [false, true].map((right) => ({ ...scene, width, height, look, right, stop: { ...shape, spots: [{ x, y }] } }))))))));
  it("never covers its marker or the light around it, and never leaves the room", () => {
    for (const plan of everywhere) {
      const { box, points, light, fields } = written(plan);
      const place = `${plan.width} × ${plan.height}, ${plan.stop.w} × ${plan.stop.h}, ${plan.look}, ${JSON.stringify(plan.stop.spots)}`;
      expect(box.left >= 0 && box.top >= 0 && box.right <= plan.width + 0.1 && box.bottom <= plan.height + 0.1, place).toBe(true);
      // Beside the picture there is no light it could cover.
      expect(distance(points[0], box), place).toBeGreaterThanOrEqual(fields ? 24 : light - 0.5);
    }
  });
  it("stands beside the picture as soon as there is room, and covers nothing of it", () => {
    for (const plan of everywhere) {
      const { box, left, right, fields, light } = written(plan);
      if (fields) expect(box.right <= left || box.left >= right).toBe(true);
      expect(light).toBeLessThanOrEqual(76);
    }
    expect([700, 1100, 1900].map((width) => arrange({ ...scene, width, height: 560 }).fields)).toEqual([0, 1, 2]);
    // A tour without a word keeps no room free.
    expect(arrange({ ...scene, width: 1100, height: 560, words: false }).fields).toBe(0);
  });
  it("has a line to its marker, and points at it", () => {
    for (const x of [5, 50, 95]) {
      const { stand, points } = written({ ...scene, width: 1100, height: 560, stop: { ...stop, spots: [{ x, y: 60 }] } });
      expect(stand.side).toBe("left");
      expect(stand.top + stand.tip).toBeCloseTo(points[0].y, 0);
      expect(stand.line?.y).toBeCloseTo(points[0].y, 0);
      expect(stand.line?.x).toBeLessThan(points[0].x);
    }
  });
  it("keeps its place from stop to stop where there is one field for it", () => {
    const lefts = [5, 50, 95].map((x) => written({ ...scene, width: 1100, height: 560, stop: { ...stop, spots: [{ x, y: 60 }] } }).stand.left);
    expect(new Set([...lefts, written({ ...scene, width: 1100, height: 560, stop: { ...stop, spots: [] } }).stand.left]).size).toBe(1);
  });
  it("is mirrored where people read from right to left", () => {
    for (const plan of everywhere.filter(({ right }) => right)) {
      const [there, here] = [written(plan), written({ ...plan, right: false, stop: { ...plan.stop, spots: plan.stop.spots.map(({ x, y }) => ({ x: 100 - x, y })) } })];
      if (there.fields === 1) expect(there.box.left).toBeCloseTo(plan.width - here.box.right, 0);
    }
  });
  it("covers none of several markers", () => {
    for (const width of [700, 1000, 1400]) {
      const { box, points } = written({ ...scene, width, stop: { ...stop, spots: [{ x: 15, y: 30 }, { x: 50, y: 55 }, { x: 85, y: 30 }] } });
      for (const point of points) expect(distance(point, box)).toBeGreaterThan(24);
    }
  });
  it("stands right beside a slim picture on a wide screen", () => {
    const { box, left, right } = written({ ...scene, width: 1800, frame: "Phone", stop: { w: 390, h: 844, spots: [{ x: 50, y: 50 }] } });
    expect(Math.min(Math.abs(left - box.right), Math.abs(box.left - right))).toBeLessThan(50);
  });
  it("without a marker is a caption in the lower corner, never in the middle", () => {
    for (const right of [false, true]) {
      const { stand, box, left, right: end, bottom, w } = written({ ...scene, width: 900, height: 760, right, stop: { ...stop, spots: [] } });
      expect(stand).toMatchObject({ side: "none", line: null });
      expect(right ? end - box.right : box.left - left).toBeCloseTo(24, 0);
      expect(bottom - box.bottom).toBeCloseTo(24, 0);
      expect(box.right - box.left).toBeLessThanOrEqual(w * 0.4 + 1);
    }
  });
  it("goes below the picture on a phone", () => {
    const layout = arrange({ ...scene, width: 390, height: 600, signW: 390 });
    expect(signRoom({ ...scene, width: 390, height: 600 })).toBe(390);
    expect(layout.narrow && layout.cropped).toBe(true);
    expect(layout.stand?.top).toBeGreaterThan(layout.bottom);
    const whole = arrange({ ...scene, width: 390, height: 600, signW: 390, whole: true });
    expect(whole.w).toBeCloseTo(388, 0);
    expect(whole.h / whole.w).toBeCloseTo(750 / 1200, 2);
  });
  it("stays beside an upright picture in a slim but low window, where the picture would be a stamp above it", () => {
    const phone = { w: 390, h: 844, spots: [{ x: 14, y: 68 }, { x: 14, y: 78 }] };
    for (const look of ["signpost", "callout", "bubble"]) {
      const { narrow, h, left, right, box } = written({ ...scene, width: 636, height: 460, frame: "Phone", look, stop: phone });
      expect(narrow).toBe(false);
      expect(h).toBeGreaterThan(440);
      expect(box.right <= left || box.left >= right).toBe(true);
    }
    // A wide picture leaves no room there, and neither does a phone that is held upright.
    expect(isNarrow({ ...scene, width: 636, height: 460 })).toBe(true);
    expect(isNarrow({ ...scene, width: 390, height: 640, frame: "Phone", stop: phone })).toBe(true);
    expect(isNarrow({ ...scene, width: 640, height: 460 })).toBe(false);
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

it("reads a sign the way its words run", () => {
  const cases: [text: string, onRight: boolean, onLeft: boolean][] = [
    ["Follow the marker.", false, false],
    ["اتبع العلامة.", true, true],
    ["DemoTrail يساعدك", true, false],
    ["Excel: افتح الملف ثم احفظه", true, true],
    ["Press حفظ to save", true, false],
    ["次の写真", false, false],
    ["לחצו כאן", true, true],
    // Nothing that has a direction of its own
    ["", true, false],
    ["12 % (3)", true, false],
  ];
  for (const [text, onRight, onLeft] of cases) expect([text, runsRight(text, true), runsRight(text, false)]).toEqual([text, onRight, onLeft]);
  expect(wordsOf({ title: "One", note: "", spots: [{ label: "two" }, { label: "" }] }).trim()).toBe("One  two");
});

it("works as a piece of text, the way an exported tour carries it", () => {
  const copy = new Function(`return (${makeStage})()`)() as ReturnType<typeof makeStage>;
  expect(copy.arrange(scene)).toEqual(arrange(scene));
  expect(copy.runsRight("اتبع العلامة.", false)).toBe(true);
});
