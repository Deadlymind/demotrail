import type { Clip } from "./webm";

// Writes an MP4 file with one H.264 track. The pictures come first, the table
// that says where and when follows, as cameras do it.

const { floor, round } = Math;
const wide = (value: number) => [floor(value / 2 ** 24) & 255, floor(value / 65536) & 255, floor(value / 256) & 255, value & 255];
const half = (value: number) => [floor(value / 256) & 255, value & 255];
const letters = (text: string) => [...text].map((sign) => sign.charCodeAt(0));

function box(name: string, ...content: (number[] | Uint8Array)[]): Uint8Array {
  const length = 8 + content.reduce((sum, part) => sum + part.length, 0);
  const bytes = new Uint8Array(length);
  bytes.set([...wide(length), ...letters(name)]);
  let at = 8;
  for (const part of content) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

/** Thousandths of a second. */
const scale = 1000;
const matrix = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(wide);

export function mp4(clip: Clip, settings: Uint8Array): Uint8Array[] {
  const { width, height, packets } = clip;
  const length = round(clip.length);
  const kind = box("ftyp", letters("isom"), wide(512), letters("isomiso2avc1mp41"));
  const total = packets.reduce((sum, packet) => sum + packet.data.length, 0);
  const data = Uint8Array.from([...wide(total + 8), ...letters("mdat")]);
  const start = kind.length + data.length;

  const times = packets.map((packet) => round(packet.time));
  const spans: { count: number; span: number }[] = [];
  times.forEach((time, index) => {
    const span = Math.max(1, (times[index + 1] ?? length) - time);
    const last = spans[spans.length - 1];
    if (last?.span === span) last.count += 1;
    else spans.push({ count: 1, span });
  });
  let position = start;
  const places = packets.map((packet) => {
    const here = position;
    position += packet.data.length;
    return here;
  });
  const keys = packets.flatMap((packet, index) => (packet.key ? [index + 1] : []));

  const picture = box("avc1", [0, 0, 0, 0, 0, 0], half(1), new Uint8Array(16), half(width), half(height), wide(0x480000), wide(0x480000), wide(0), half(1), new Uint8Array(32), half(24), half(0xffff), box("avcC", settings));
  const table = box(
    "stbl",
    box("stsd", wide(0), wide(1), picture),
    box("stts", wide(0), wide(spans.length), spans.flatMap(({ count, span }) => [...wide(count), ...wide(span)])),
    box("stss", wide(0), wide(keys.length), keys.flatMap(wide)),
    box("stsc", wide(0), wide(1), wide(1), wide(1), wide(1)),
    box("stsz", wide(0), wide(0), wide(packets.length), packets.flatMap((packet) => wide(packet.data.length))),
    box("stco", wide(0), wide(places.length), places.flatMap(wide)),
  );
  const media = box("minf", box("vmhd", wide(1), new Uint8Array(8)), box("dinf", box("dref", wide(0), wide(1), box("url ", wide(1)))), table);
  const track = box(
    "trak",
    box("tkhd", wide(3), wide(0), wide(0), wide(1), wide(0), wide(length), new Uint8Array(8), half(0), half(0), half(0), half(0), matrix, wide(width * 65536), wide(height * 65536)),
    box("mdia", box("mdhd", wide(0), wide(0), wide(0), wide(scale), wide(length), half(0x55c4), half(0)), box("hdlr", wide(0), wide(0), letters("vide"), new Uint8Array(12), letters("DemoTrail\0")), media),
  );
  const movie = box("moov", box("mvhd", wide(0), wide(0), wide(0), wide(scale), wide(length), wide(0x10000), half(0x100), new Uint8Array(10), matrix, new Uint8Array(24), wide(2)), track);
  return [kind, data, ...packets.map((packet) => packet.data), movie];
}
