import { loadImage, paintCover } from "@/engine/pictures";
import { newId, type Screen, type Trail, validate } from "@/engine/trail";
import { readKey, removeKey, writeKey } from "@/kit";

// What stays on this device: the tour in progress, earlier tours on a shelf,
// and screenshots on their way from the home page to the editor.

export const draftKey = "demotrail";
export const incomingKey = "demotrail:incoming";
const shelfKey = "demotrail:shelf";
const tourKey = (id: string) => `demotrail:tour:${id}`;

export type Kept = { id: string; title: string; stops: number; at: number; picture: string };

/** The first stop, small and with its covers on. */
async function thumbnail(trail: Trail): Promise<string> {
  const [first] = trail.screens;
  if (!first) return "";
  const image = await loadImage(first.src);
  const board = document.createElement("canvas");
  board.width = 320;
  board.height = Math.round(Math.min(320, (320 * image.naturalHeight) / image.naturalWidth));
  const pen = board.getContext("2d");
  if (!pen) return "";
  const high = (320 * image.naturalHeight) / image.naturalWidth;
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, board.width, board.height);
  pen.drawImage(image, 0, 0, 320, high);
  for (const cover of first.covers) paintCover(pen, { ...cover, kind: "solid" }, 320, high);
  return board.toDataURL("image/jpeg", 0.8);
}

/** All tours that were put away, the last one first. One that is open again still has its older state here. */
export async function shelf(): Promise<Kept[]> {
  const list = await readKey<Kept[]>(shelfKey).catch(() => undefined);
  return Array.isArray(list) ? list : [];
}

export async function keep(id: string, trail: Trail): Promise<void> {
  if (!trail.screens.length) return;
  const entry: Kept = { id, title: trail.title, stops: trail.screens.length, at: Date.now(), picture: await thumbnail(trail).catch(() => "") };
  await writeKey(tourKey(id), trail);
  await writeKey(shelfKey, [entry, ...(await shelf()).filter((one) => one.id !== id)]);
}

export async function takeDown(id: string): Promise<Trail | null> {
  const trail = await readKey<unknown>(tourKey(id));
  return trail === undefined ? null : validate(trail);
}

export async function discard(id: string): Promise<void> {
  const list = await shelf();
  const others = list.filter((one) => one.id !== id);
  if (others.length < list.length) await writeKey(shelfKey, others);
  await removeKey(tourKey(id));
}

/** How many tours this device holds, counting the open one once. */
export async function count(): Promise<number> {
  const draft = await readKey<{ value?: { id?: string } }>(draftKey).catch(() => undefined);
  const ids = new Set((await shelf()).map((one) => one.id));
  if (draft) ids.add(draft.value?.id ?? "");
  return ids.size;
}

export async function takeIncoming(): Promise<Screen[]> {
  const screens = await readKey<Screen[]>(incomingKey).catch(() => undefined);
  if (!Array.isArray(screens) || !screens.length) return [];
  await removeKey(incomingKey);
  return screens;
}

/** Drafts from before this version lived in a database of their own. They move once. */
export async function takeLegacy(): Promise<{ id: string; trail: Trail } | null> {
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
  indexedDB.deleteDatabase("demotrail");
  return { id: newId(), trail };
}

/** Removes every tour this app has kept on the device. */
export async function forgetEverything(): Promise<void> {
  for (const { id } of await shelf()) await removeKey(tourKey(id));
  for (const key of [shelfKey, draftKey, incomingKey]) await removeKey(key);
  sessionStorage.removeItem("demotrail.marker");
  indexedDB.deleteDatabase("demotrail");
}
