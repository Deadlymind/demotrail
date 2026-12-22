import type { Show, Stop } from "./player";
import { type Cover, limits, newScreen, type Screen, type Trail, TrailError } from "./trail";

// Pictures on their way in and out: reading files, painting covers, measuring.

export type Size = { w: number; h: number };

export async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    // Some browsers refuse to decode a large picture ahead of time but show it all the same.
    if (!image.complete) {
      await new Promise((done) => {
        image.onload = done;
        image.onerror = done;
      });
    }
  }
  if (!image.naturalWidth) throw new TrailError("This project contains an unreadable screenshot.");
  return image;
}

const sizes = new Map<string, Size>();
export async function sizeOf(src: string): Promise<Size> {
  const known = sizes.get(src);
  if (known) return known;
  const image = await loadImage(src);
  const size = { w: image.naturalWidth, h: image.naturalHeight };
  if (sizes.size > 200) sizes.clear();
  sizes.set(src, size);
  return size;
}
export const knownSize = (src: string): Size | undefined => sizes.get(src);

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = Math.max(1, Math.round(w));
  element.height = Math.max(1, Math.round(h));
  const pen = element.getContext("2d");
  if (!pen) throw new TrailError("This browser has no room left for pictures. Close other tabs and try again.");
  return [element, pen];
}

const encode = (element: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((done) => element.toBlob(done, type, quality));

async function toDataUrl(element: HTMLCanvasElement): Promise<string> {
  // Safari writes PNG when asked for WebP, which would be several times larger.
  const webp = await encode(element, "image/webp", 0.94);
  const blob = webp?.type === "image/webp" ? webp : ((await encode(element, "image/jpeg", 0.94)) ?? webp);
  if (!blob) throw new TrailError("This browser has no room left for pictures. Close other tabs and try again.");
  return new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Reads a picture file into a data URL. Place and camera of a photo are left behind on the way. */
export async function readPicture(file: Blob): Promise<string> {
  if (file.size > limits.picture) throw new TrailError("Choose pictures under 16 MB each.");
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url).catch(() => {
      throw new TrailError("Could not open that image.");
    });
    // Large enough for a sharp close-up, small enough for the memory of a phone.
    const { naturalWidth: w, naturalHeight: h } = image;
    const scale = Math.min(1, 2400 / w, 8000 / h, Math.sqrt(14_000_000 / (w * h)));
    const [element, pen] = canvas(w * scale, h * scale);
    // JPEG knows no holes: what is see-through becomes white, as it would on a page.
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, element.width, element.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, 0, 0, element.width, element.height);
    const src = await toDataUrl(element);
    sizes.set(src, { w: element.width, h: element.height });
    return src;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** "03 - Send a message.png" becomes "Send a message". In a list of numbered files, so does "3 Send a message.png". */
export function titleOf(name: string, numbered = false): string {
  const plain = name
    .replace(/\.[^.]+$/, "")
    .replace(numbered ? /^\d{1,3}\s*[-_.)]*\s*(?=\S)/ : /^\d+\s*[-_.)]\s*(?=\S)/, "")
    .replace(/[-_]+/g, " ")
    .trim();
  // A name that a machine gave says nothing about the picture.
  return /^(image|img|screenshot|screen shot|bildschirmfoto|capture|clipboard|unbenannt|untitled)?[\s\d.:,()-]*(at|um|à)?[\s\d.:,()-]*(am|pm)?$/i.test(plain) ? "" : plain;
}

/**
 * Reads pictures in the order of their names. A broken one does not hold up
 * the others: `onBroken` hears its name.
 */
export async function readScreens(files: readonly File[], onBroken: (name: string) => void): Promise<Screen[]> {
  const list: Screen[] = [];
  const problems: { name: string; problem: unknown }[] = [];
  const numbered = files.length > 1 && files.every((file) => /^\d{1,3}\D/.test(file.name));
  for (const file of [...files].sort((one, other) => one.name.localeCompare(other.name, undefined, { numeric: true }))) {
    try {
      list.push(newScreen(await readPicture(file), titleOf(file.name, numbered)));
    } catch (problem) {
      problems.push({ name: file.name, problem });
    }
  }
  if (!list.length && problems.length) throw problems[0].problem;
  for (const { name } of problems) onBroken(name);
  return list;
}

/**
 * How many cells are left of a covered area. A cell is never smaller than a
 * good third of the shorter side, so no letter keeps its shape.
 */
export function grid(w: number, h: number): { columns: number; rows: number } {
  const cell = Math.max(18, Math.min(w, h) / 2.4);
  return { columns: Math.max(1, Math.round(w / cell)), rows: Math.max(1, Math.round(h / cell)) };
}

/** The average colour of every cell. Everything finer than that is gone. */
export function averages(data: Uint8ClampedArray, w: number, h: number, columns: number, rows: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [left, right] = [Math.floor((column * w) / columns), Math.max(Math.floor(((column + 1) * w) / columns), Math.floor((column * w) / columns) + 1)];
      const [top, bottom] = [Math.floor((row * h) / rows), Math.max(Math.floor(((row + 1) * h) / rows), Math.floor((row * h) / rows) + 1)];
      const sum = [0, 0, 0];
      for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) for (let part = 0; part < 3; part += 1) sum[part] += data[(y * w + x) * 4 + part];
      const count = (right - left) * (bottom - top);
      // Sixteen steps for each colour are enough to look right and too few to work backwards from.
      for (let part = 0; part < 3; part += 1) result[(row * columns + column) * 4 + part] = Math.round(sum[part] / count / 17) * 17;
      result[(row * columns + column) * 4 + 3] = 255;
    }
  }
  return result;
}

export const coverInk = "#0a1b3d";

/** Paints one cover. What was under it is not in the canvas afterwards. */
export function paintCover(pen: CanvasRenderingContext2D, cover: Cover, w: number, h: number): void {
  const x = Math.floor((cover.x / 100) * w);
  const y = Math.floor((cover.y / 100) * h);
  const right = Math.min(w, Math.ceil(((cover.x + cover.w) / 100) * w));
  const bottom = Math.min(h, Math.ceil(((cover.y + cover.h) / 100) * h));
  const [wide, high] = [Math.max(1, right - x), Math.max(1, bottom - y)];
  if (cover.kind === "solid") {
    pen.fillStyle = coverInk;
    pen.fillRect(x, y, wide, high);
    return;
  }
  const { columns, rows } = grid(wide, high);
  const cells = averages(pen.getImageData(x, y, wide, high).data, wide, high, columns, rows);
  const [small, tip] = canvas(columns, rows);
  tip.putImageData(new ImageData(new Uint8ClampedArray(cells), columns, rows), 0, 0);
  pen.save();
  pen.beginPath();
  pen.rect(x, y, wide, high);
  pen.clip();
  pen.imageSmoothingEnabled = cover.kind === "blur";
  pen.imageSmoothingQuality = "high";
  pen.drawImage(small, x, y, wide, high);
  pen.restore();
}

const burnt = new Map<string, Map<string, string>>();

/** The picture as others get to see it: covers are part of it, the original is not. */
export async function burn(src: string, covers: readonly Cover[]): Promise<string> {
  if (!covers.length) return src;
  const key = JSON.stringify(covers);
  const known = burnt.get(src)?.get(key);
  if (known) return known;
  const image = await loadImage(src);
  const [element, pen] = canvas(image.naturalWidth, image.naturalHeight);
  pen.drawImage(image, 0, 0, element.width, element.height);
  for (const cover of covers) paintCover(pen, cover, element.width, element.height);
  const result = await toDataUrl(element);
  sizes.set(result, { w: element.width, h: element.height });
  // Dragging a cover makes many of them, and only the last few are asked for again.
  if (burnt.size > 60) burnt.clear();
  const versions = burnt.get(src) ?? new Map<string, string>();
  if (versions.size > 4) versions.clear();
  burnt.set(src, versions.set(key, result));
  return result;
}

// A screen never changes in place, so what was made of it stays right.
const prepared = new WeakMap<Screen, Stop>();
async function toStop(screen: Screen): Promise<Stop> {
  const known = prepared.get(screen);
  if (known) return known;
  const src = await burn(screen.src, screen.covers);
  const { w, h } = await sizeOf(src);
  const stop = { id: screen.id, src, w, h, title: screen.title, note: screen.note, ...(screen.zoom ? { zoom: screen.zoom } : {}), spots: screen.spots.map(({ x, y, label, target }) => ({ x, y, label, target })) };
  prepared.set(screen, stop);
  return stop;
}

/** A tour as it leaves the editor: covered, measured, and without the notes for the presenter. */
export async function toShow(trail: Trail, lang: string, right: boolean): Promise<Show> {
  const stops: Stop[] = [];
  // One after the other: fifty screenshots at once are too much for a phone.
  for (const screen of trail.screens) stops.push(await toStop(screen));
  const { title, look, ground, accent, sign, frame, delay, zoom, dim, pointer, line } = trail;
  return { title, lang, right, look, ground, accent, sign, frame, delay, zoom, dim, pointer, line, stops };
}
