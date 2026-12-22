// The tour itself: what it is made of, what a valid project file looks like,
// and every change that can be made to it. Nothing in here touches the page.

export const limits = {
  screens: 50,
  spots: 30,
  covers: 30,
  title: 200,
  note: 2000,
  talk: 4000,
  label: 160,
  address: 2000,
  /** Characters of picture data in one tour. */
  pictures: 75_000_000,
  /** Bytes of one screenshot, and of one project file. */
  picture: 16 * 1024 * 1024,
  project: 90 * 1024 * 1024,
} as const;

export const looks = ["signpost", "callout", "bubble", "subtitles"] as const;
export const grounds = ["light", "sign", "dark"] as const;
export const frames = ["Browser", "Phone", "None"] as const;
export const coverKinds = ["solid", "blur", "pixels"] as const;
export type Look = (typeof looks)[number];
export type Ground = (typeof grounds)[number];
export type Frame = (typeof frames)[number];
export type CoverKind = (typeof coverKinds)[number];

/** Leads out of the tour instead of to another screen. */
export const theEnd = "#end";

/** A marker. The place is in percent of the picture. */
export type Spot = {
  x: number;
  y: number;
  label: string;
  /** "" is the next screen, otherwise the id of a screen, "#end" or a web address. */
  target: string;
};
/** Something private, painted over before a picture leaves the editor. In percent of the picture. */
export type Cover = { x: number; y: number; w: number; h: number; kind: CoverKind };
export type Screen = {
  id: string;
  src: string;
  title: string;
  note: string;
  /** Notes for the person who presents. They never leave the editor. */
  talk: string;
  /** How close the picture comes at this stop, or null for the same as everywhere. */
  zoom: number | null;
  spots: Spot[];
  covers: Cover[];
};
export type Trail = {
  title: string;
  frame: Frame;
  look: Look;
  ground: Ground;
  /** The colour of markers. */
  accent: string;
  /** The colour of signs. */
  sign: string;
  /** Seconds at each stop while the tour plays by itself. */
  delay: number;
  /** How close the picture comes to the marker. 1 keeps it still. */
  zoom: number;
  /** How far everything around the marker steps back, from 0 to 0.8. */
  dim: number;
  pointer: boolean;
  /** Show the route above the picture. */
  line: boolean;
  /** Carry the road sign letters in the file. */
  letters: boolean;
  screens: Screen[];
};

/** Something the visitor can do something about. The message is a key for the dictionary. */
export class TrailError extends Error {
  readonly values?: Record<string, string | number>;
  constructor(message: string, values?: Record<string, string | number>) {
    super(message);
    this.values = values;
  }
}

/** How a new tour looks. */
export const fresh = {
  frame: "Browser",
  look: "signpost",
  ground: "light",
  accent: "#ffc400",
  sign: "#0b4fc4",
  delay: 4,
  zoom: 1.25,
  dim: 0.2,
  pointer: true,
  line: true,
  letters: true,
} as const satisfies Omit<Trail, "title" | "screens">;

/** Tours made before there were looks keep the one they had. */
const before = { look: "bubble", ground: "light", sign: "#161720", delay: 4, zoom: 1, dim: 0, pointer: false, line: true, letters: false } as const;

export const isAddress = (target: string): boolean => /^(https?:\/\/|mailto:|tel:)\S+$/i.test(target);

/** "example.com" becomes an address, "nora@example.com" a mail. Empty when it is neither. */
export function toAddress(text: string): string {
  const typed = text.trim();
  if (isAddress(typed)) return typed;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(typed)) return `mailto:${typed}`;
  return /^[^\s/@:]+\.[^\s/@:.]{2,}(:\d+)?([/?#]\S*)?$/.test(typed) ? `https://${typed}` : "";
}

export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
const tenth = (value: number): number => Math.round(value * 10) / 10;

/** Keeps a marker on the picture. */
export const onPicture = (x: number, y: number): { x: number; y: number } => ({ x: clamp(tenth(x), 0.5, 99.5), y: clamp(tenth(y), 0.5, 99.5) });

const hundredth = (value: number): number => Math.round(value * 100) / 100;
/** Keeps a cover on the picture and big enough to take hold of. On a long page a line of text is less than half a percent high. */
export function fitCover<T extends { x: number; y: number; w: number; h: number }>(cover: T): T {
  const w = clamp(hundredth(cover.w), 0.5, 100);
  const h = clamp(hundredth(cover.h), 0.2, 100);
  return { ...cover, w, h, x: hundredth(clamp(cover.x, 0, 100 - w)), y: hundredth(clamp(cover.y, 0, 100 - h)) };
}

/** A cover of a handy size around this point: as flat as a line of text, and beside those that are there already. */
export function coverAt(x: number, y: number, size: { w: number; h: number }, kind: CoverKind, taken: readonly Cover[] = []): Cover {
  const w = size.h > size.w ? 36 : 20;
  const h = (w * 0.1875 * size.w) / size.h;
  const cover = { x: x - w / 2, y: y - h / 2, w, h, kind };
  while (taken.some((one) => Math.abs(one.x - cover.x) < 1 && Math.abs(one.y - cover.y) < h)) cover.y += h * 1.4;
  return fitCover(cover);
}

/** Cuts a text without leaving half a character behind. */
export const cut = (text: string, most: number): string => (text.length <= most ? text : text.slice(0, most).replace(/[\uD800-\uDBFF]$/, ""));

export function newId(): string {
  return crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint32Array(4))].map((part) => part.toString(36)).join("-");
}

export const newScreen = (src: string, title: string, id = newId()): Screen => ({ id, src, title: cut(title, limits.title), note: "", talk: "", zoom: null, spots: [], covers: [] });

export function checkSize(screens: readonly Screen[]): void {
  if (screens.length > limits.screens) throw new TrailError("Add up to 50 screens per tour.");
  if (screens.reduce((sum, screen) => sum + screen.src.length, 0) > limits.pictures) throw new TrailError("This tour is too large. Try smaller screenshots.");
}

// Reading a project file. Everything in it may be wrong, so nothing is taken over unseen.

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown, most: number): value is string => typeof value === "string" && value.length <= most;
const isBetween = (value: unknown, least: number, most: number): value is number => typeof value === "number" && Number.isFinite(value) && value >= least && value <= most;
const isColour = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const isPicture = (value: unknown): value is string => typeof value === "string" && /^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i.test(value);
const isFlag = (value: unknown): value is boolean => typeof value === "boolean";
const isOneOf =
  <T extends string>(list: readonly T[]) =>
  (value: unknown): value is T =>
    (list as readonly unknown[]).includes(value);

/** The value when it is right, the usual one when it is missing, and an error when it is wrong. */
function take<T>(value: unknown, right: (value: unknown) => value is T, usual: T): T {
  if (value === undefined) return usual;
  if (!right(value)) throw new TrailError("This project file has a setting that DemoTrail does not know. Save it again in the newest version.");
  return value;
}

/** Checks a project of any origin and returns a clean copy, or explains what is wrong with it. */
export function validate(value: unknown): Trail {
  if (!isObject(value) || !isText(value.title, limits.title) || !isColour(value.accent) || !isOneOf(frames)(value.frame) || !Array.isArray(value.screens) || value.screens.length < 1 || value.screens.length > limits.screens) {
    throw new TrailError("Choose a DemoTrail project with 1–50 screens.");
  }
  const list: unknown[] = value.screens;
  const ids = new Set(list.map((screen) => (isObject(screen) ? screen.id : undefined)));
  if (ids.size !== list.length) throw new TrailError("Two screens in this project have the same number, so markers cannot tell them apart.");

  const screens = list.map((screen, index): Screen => {
    const broken = () => new TrailError("Stop {number} in this project cannot be read.", { number: index + 1 });
    if (!isObject(screen) || !isText(screen.id, 128) || screen.id === "" || screen.id.startsWith("#") || isAddress(screen.id)) throw broken();
    if (!isText(screen.title, limits.title) || !isText(screen.note, limits.note) || !isPicture(screen.src)) throw broken();
    if (!Array.isArray(screen.spots) || screen.spots.length > limits.spots) throw broken();
    const spots = (screen.spots as unknown[]).map((spot): Spot => {
      const wrong = () => new TrailError("A marker at stop {number} in this project cannot be read.", { number: index + 1 });
      if (!isObject(spot) || !isText(spot.label, limits.label) || !isBetween(spot.x, 0, 100) || !isBetween(spot.y, 0, 100) || !isText(spot.target, limits.address)) throw wrong();
      if (spot.target !== "" && spot.target !== theEnd && !ids.has(spot.target) && !isAddress(spot.target)) throw wrong();
      return { x: spot.x, y: spot.y, label: spot.label, target: spot.target };
    });
    const found: unknown = screen.covers ?? [];
    if (!Array.isArray(found) || found.length > limits.covers) throw broken();
    // A cover that cannot be read must not be skipped: something private is under it.
    const covers = (found as unknown[]).map((cover): Cover => {
      if (!isObject(cover) || !isBetween(cover.x, 0, 100) || !isBetween(cover.y, 0, 100) || !isBetween(cover.w, 0, 100) || !isBetween(cover.h, 0, 100) || !isOneOf(coverKinds)(cover.kind)) throw broken();
      return fitCover({ x: cover.x, y: cover.y, w: cover.w, h: cover.h, kind: cover.kind });
    });
    return { id: screen.id, src: screen.src, title: screen.title, note: screen.note, talk: take(screen.talk, (text): text is string => isText(text, limits.talk), ""), zoom: take(screen.zoom, (zoom): zoom is number | null => zoom === null || isBetween(zoom, 1, 2.5), null), spots, covers };
  });
  checkSize(screens);

  const usual = value.look === undefined ? before : fresh;
  return {
    title: value.title,
    frame: value.frame,
    accent: value.accent,
    look: take(value.look, isOneOf(looks), usual.look),
    ground: take(value.ground, isOneOf(grounds), usual.ground),
    sign: take(value.sign, isColour, usual.sign),
    delay: take(value.delay, (delay): delay is number => isBetween(delay, 2, 15) && Number.isInteger(delay), usual.delay),
    zoom: take(value.zoom, (zoom): zoom is number => isBetween(zoom, 1, 2.5), usual.zoom),
    dim: take(value.dim, (dim): dim is number => isBetween(dim, 0, 0.8), usual.dim),
    pointer: take(value.pointer, isFlag, usual.pointer),
    line: take(value.line, isFlag, usual.line),
    letters: take(value.letters, isFlag, usual.letters),
    screens,
  };
}

/** Reads the text of a project file. */
export function readProject(source: string): Trail {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new TrailError("Could not read this project. Choose a valid DemoTrail JSON file.");
  }
  return validate(value);
}

// Changes. Each one returns a new tour and leaves the old one as it was, which is what undo needs.

export const setScreen = (trail: Trail, at: number, change: Partial<Screen>): Trail => ({ ...trail, screens: trail.screens.map((screen, index) => (index === at ? { ...screen, ...change } : screen)) });

export const setSpot = (trail: Trail, at: number, pin: number, change: Partial<Spot>): Trail =>
  setScreen(trail, at, { spots: trail.screens[at].spots.map((spot, index) => (index === pin ? { ...spot, ...change } : spot)) });

export function addSpot(trail: Trail, at: number, spot: Spot): Trail {
  if (trail.screens[at].spots.length >= limits.spots) throw new TrailError("Each stop can have up to 30 markers.");
  return setScreen(trail, at, { spots: [...trail.screens[at].spots, { ...spot, ...onPicture(spot.x, spot.y) }] });
}

/** The part of a picture that is being looked at: its middle and its height, in percent. */
export type Part = { y: number; high: number };

/** A place where no other marker is, in the part of the picture that is seen. */
export function freePlace(spots: readonly { x: number; y: number }[], { y: middle, high }: Part = { y: 50, high: 100 }): { x: number; y: number } {
  const places = [50, 30, 70, 10, 90].flatMap((x) => [0, -0.2, 0.2, -0.36, 0.36].map((row) => onPicture(x, middle + row * high)));
  return places.find(({ x, y }) => spots.every((spot) => Math.hypot(spot.x - x, spot.y - y) > 12)) ?? onPicture(50, middle);
}

export const removeSpot = (trail: Trail, at: number, pin: number): Trail => setScreen(trail, at, { spots: trail.screens[at].spots.filter((_, index) => index !== pin) });

export function addCover(trail: Trail, at: number, cover: Cover): Trail {
  if (trail.screens[at].covers.length >= limits.covers) throw new TrailError("Each stop can have up to 30 covers.");
  return setScreen(trail, at, { covers: [...trail.screens[at].covers, fitCover(cover)] });
}

export const setCover = (trail: Trail, at: number, index: number, change: Partial<Cover>): Trail =>
  setScreen(trail, at, { covers: trail.screens[at].covers.map((cover, one) => (one === index ? fitCover({ ...cover, ...change }) : cover)) });

export const removeCover = (trail: Trail, at: number, index: number): Trail => setScreen(trail, at, { covers: trail.screens[at].covers.filter((_, one) => one !== index) });

const samePlace = (a: Cover, b: Cover) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** The same cover on every stop: an address in the corner is usually on all of them. */
export function coverEverywhere(trail: Trail, cover: Cover): Trail {
  return {
    ...trail,
    screens: trail.screens.map((screen) => (screen.covers.length >= limits.covers || screen.covers.some((one) => samePlace(one, cover)) ? screen : { ...screen, covers: [...screen.covers, { ...cover }] })),
  };
}

/** Markers that led to the removed screen lead to the next one instead. */
export function removeScreen(trail: Trail, id: string): Trail {
  return {
    ...trail,
    screens: trail.screens.filter((screen) => screen.id !== id).map((screen) => ({ ...screen, spots: screen.spots.map((spot) => (spot.target === id ? { ...spot, target: "" } : spot)) })),
  };
}

/** A copy right after the original. A marker that led to its own screen leads to its own copy. */
export function duplicateScreen(trail: Trail, at: number, title: string, id = newId()): Trail {
  const screen = trail.screens[at];
  const copy: Screen = { ...screen, id, title: cut(title, limits.title), spots: screen.spots.map((spot) => ({ ...spot, target: spot.target === screen.id ? id : spot.target })), covers: screen.covers.map((cover) => ({ ...cover })) };
  const screens = trail.screens.toSpliced(at + 1, 0, copy);
  checkSize(screens);
  return { ...trail, screens };
}

export function moveScreen(trail: Trail, from: number, to: number): Trail {
  const target = clamp(to, 0, trail.screens.length - 1);
  if (from === target) return trail;
  const screens = [...trail.screens];
  screens.splice(target, 0, ...screens.splice(from, 1));
  return { ...trail, screens };
}

export function addScreens(trail: Trail, added: readonly Screen[], at = trail.screens.length): Trail {
  const screens = trail.screens.toSpliced(at, 0, ...added);
  checkSize(screens);
  return { ...trail, screens };
}

/** What a project file contains. The pictures in it are the originals, without covers. */
export const projectText = (trail: Trail): string => JSON.stringify({ demotrail: 2, ...trail });
