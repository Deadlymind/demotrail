import { loadImage, paintCover } from "@/engine/pictures";
import { newId, type Screen, type Trail, validate } from "@/engine/trail";
import { readKey, removeKey, writeKey } from "@/kit";

// What stays on this device. Every tour has an entry of its own, written by the
// draft keeper of the kit, so two tabs with two tours never meet. A short list
// in localStorage says which tours there are. It is written at once, so a page
// that closes cannot leave a tour behind that nobody finds again.

export const incomingKey = "demotrail:incoming";
/** Raised when the shape of a kept tour changes. */
export const tourVersion = 1;
export const tourKey = (id: string): string => `demotrail:tour:${id}`;
const pictureKey = (id: string): string => `demotrail:picture:${id}`;

const listKey = "demotrail.tours";
const lastKey = "demotrail.last";
/** The tour of this tab, which comes back when the tab is loaded anew. */
const hereKey = "demotrail.here";
export const keepingKey = "demotrail.keep";

export type Card = { id: string; title: string; stops: number; at: number };
export type Kept = Card & { picture: string };

const isCard = (one: unknown): one is Card => {
  const { id, title, stops, at } = (one ?? {}) as Partial<Card>;
  return typeof id === "string" && !!id && typeof title === "string" && typeof stops === "number" && typeof at === "number";
};

/** Every tour on this device, the last one first. */
export function cards(): Card[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(listKey) ?? "[]");
    return Array.isArray(list) ? list.filter(isCard) : [];
  } catch {
    return [];
  }
}

/** Puts a tour on the list, or brings its entry up to date. False when the browser refuses. */
export function note(card: Card): boolean {
  try {
    localStorage.setItem(listKey, JSON.stringify([card, ...cards().filter((one) => one.id !== card.id)].sort((one, other) => other.at - one.at)));
    localStorage.setItem(lastKey, card.id);
    sessionStorage.setItem(hereKey, card.id);
    return true;
  } catch {
    return false;
  }
}

/** The tours to go on with, the likeliest one first: that of this tab, the last one anywhere, any other. */
export function toGoOn(): string[] {
  const list = cards().map(({ id }) => id);
  return [...new Set([sessionStorage.getItem(hereKey) ?? "", localStorage.getItem(lastKey) ?? "", ...list])].filter((id) => list.includes(id));
}

export const isKeeping = (): boolean => localStorage.getItem(keepingKey) !== "no";
export const setKeeping = (on: boolean): void => (on ? localStorage.removeItem(keepingKey) : localStorage.setItem(keepingKey, "no"));

/** The first stop, small and with its covers on. */
async function thumbnail(first: Screen): Promise<string> {
  const image = await loadImage(first.src);
  const high = (320 * image.naturalHeight) / image.naturalWidth;
  const board = document.createElement("canvas");
  board.width = 320;
  board.height = Math.round(Math.min(320, high));
  const pen = board.getContext("2d");
  if (!pen) return "";
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, board.width, board.height);
  pen.drawImage(image, 0, 0, 320, high);
  for (const cover of first.covers) paintCover(pen, { ...cover, kind: "solid" }, 320, high);
  return board.toDataURL("image/jpeg", 0.8);
}
/** The picture of a tour in the list. Without it the tour is there all the same. */
export async function drawCard(id: string, first: Screen): Promise<void> {
  const picture = await thumbnail(first);
  // The tour may have been deleted while its picture was drawn.
  if (cards().some((one) => one.id === id)) await writeKey(pictureKey(id), picture);
}

export const shelf = (): Promise<Kept[]> => Promise.all(cards().map(async (card) => ({ ...card, picture: (await readKey<string>(pictureKey(card.id)).catch(() => "")) ?? "" })));

/** Takes a tour off this device for good, with the version another tab may have left. */
export async function discard(id: string): Promise<void> {
  for (const key of [tourKey(id), `${tourKey(id)}~other`, pictureKey(id)]) await removeKey(key);
  const list = cards();
  if (list.some((one) => one.id === id)) localStorage.setItem(listKey, JSON.stringify(list.filter((one) => one.id !== id)));
}

export async function takeIncoming(): Promise<Screen[]> {
  const screens = await readKey<Screen[]>(incomingKey).catch(() => undefined);
  if (!Array.isArray(screens) || !screens.length) return [];
  await removeKey(incomingKey);
  return screens;
}

/**
 * The first version of the app kept one draft in a database of its own. It
 * moves to the other tours once. Handed back when this device has no room for
 * it: then it stays where it is, too.
 */
export async function moveLegacy(): Promise<Trail | null> {
  const draft = await new Promise<unknown>((done) => {
    const request = indexedDB.open("demotrail", 1);
    // Nothing there: leave without creating it.
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => done(undefined);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const read = db.transaction("projects").objectStore("projects").get("draft");
        read.onsuccess = () => done(read.result);
        read.onerror = () => done(undefined);
      } catch {
        done(undefined);
      } finally {
        db.close();
      }
    };
  });
  if (draft === undefined) return null;
  const trail = validate(draft);
  const id = newId();
  const at = Date.now();
  try {
    if (!isKeeping()) return trail;
    await writeKey(tourKey(id), { version: tourVersion, at, value: trail });
  } catch {
    return trail;
  }
  if (!note({ id, title: trail.title, stops: trail.screens.length, at })) return trail;
  void drawCard(id, trail.screens[0]).catch(() => undefined);
  indexedDB.deleteDatabase("demotrail");
  return null;
}

/** Removes every tour this app has kept on the device. */
export async function forgetEverything(): Promise<void> {
  for (const { id } of cards()) await discard(id);
  await removeKey(incomingKey);
  for (const key of [listKey, lastKey]) localStorage.removeItem(key);
  for (const key of [hereKey, "demotrail.marker"]) sessionStorage.removeItem(key);
  indexedDB.deleteDatabase("demotrail");
}
