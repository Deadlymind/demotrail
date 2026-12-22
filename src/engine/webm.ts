// Writes a WebM file. It holds one track of pictures, each with its own time,
// and an index, so that a player can jump to any stop.

export type Packet = { data: Uint8Array; /** Milliseconds. */ time: number; key: boolean };
export type Clip = { width: number; height: number; /** Milliseconds. */ length: number; packets: readonly Packet[] };

type Part = Uint8Array | number[] | Part[];

function flat(part: Part, into: Uint8Array[]): Uint8Array[] {
  if (part instanceof Uint8Array) into.push(part);
  else if (part.length && typeof part[0] !== "number") for (const inner of part as Part[]) flat(inner, into);
  else into.push(Uint8Array.from(part as number[]));
  return into;
}
const lengthOf = (parts: readonly Uint8Array[]) => parts.reduce((sum, part) => sum + part.length, 0);

/** The length of an element, always in eight bytes so it can be known in advance. */
function size(value: number): number[] {
  const bytes = [1];
  for (let shift = 6; shift >= 0; shift -= 1) bytes.push(Math.floor(value / 256 ** shift) & 255);
  return bytes;
}
const id = (value: number): number[] => {
  const bytes: number[] = [];
  for (let rest = value; rest > 0; rest = Math.floor(rest / 256)) bytes.unshift(rest & 255);
  return bytes;
};
function element(name: number, content: Part): Uint8Array[] {
  const parts = flat(content, []);
  return [Uint8Array.from([...id(name), ...size(lengthOf(parts))]), ...parts];
}
const whole = (name: number, value: number): Uint8Array[] => element(name, value ? id(value) : [0]);
const text = (name: number, value: string): Uint8Array[] => element(name, new TextEncoder().encode(value));
function float(name: number, value: number): Uint8Array[] {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setFloat64(0, value);
  return element(name, bytes);
}

export function webm(clip: Clip, codec: "V_VP9" | "V_VP8"): Uint8Array[] {
  const head = element(0x1a45dfa3, [whole(0x4286, 1), whole(0x42f7, 1), whole(0x42f2, 4), whole(0x42f3, 8), text(0x4282, "webm"), whole(0x4287, 2), whole(0x4285, 2)]);
  const info = element(0x1549a966, [whole(0x2ad7b1, 1_000_000), text(0x4d80, "DemoTrail"), text(0x5741, "DemoTrail"), float(0x4489, clip.length)]);
  const track = element(0x1654ae6b, element(0xae, [whole(0xd7, 1), whole(0x73c5, 1), whole(0x9c, 0), whole(0x83, 1), text(0x86, codec), element(0xe0, [whole(0xb0, clip.width), whole(0xba, clip.height)])]));

  // A cluster begins with a picture that needs no other, and lasts less than half a minute.
  const clusters: { time: number; packets: Packet[] }[] = [];
  for (const packet of clip.packets) {
    const time = Math.round(packet.time);
    const open = clusters[clusters.length - 1];
    if (!open || packet.key || time - open.time > 30_000) clusters.push({ time, packets: [packet] });
    else open.packets.push(packet);
  }
  const written = clusters.map(({ time, packets }) =>
    element(0x1f43b675, [
      whole(0xe7, time),
      ...packets.map((packet) => {
        const away = Math.round(packet.time) - time;
        return element(0xa3, [[0x81, (away >> 8) & 255, away & 255, packet.key ? 0x80 : 0], packet.data]);
      }),
    ]),
  );
  const starts = clusters.map(({ packets }) => packets[0].key);
  // The index stands before the pictures. Its own length has to be known to say where they are.
  const index = (offset: number) => {
    let position = offset;
    return element(
      0x1c53bb6b,
      written.flatMap((cluster, at) => {
        const here = position;
        position += lengthOf(cluster);
        const place = new Uint8Array(8);
        new DataView(place.buffer).setBigUint64(0, BigInt(here));
        return starts[at] ? [element(0xbb, [whole(0xb3, clusters[at].time), element(0xb7, [whole(0xf7, 1), element(0xf1, place)])])] : [];
      }),
    );
  };
  const front = lengthOf(info) + lengthOf(track);
  const cues = index(front + lengthOf(index(0)));
  const body = [...info, ...track, ...cues, ...written.flat()];
  return [...head, Uint8Array.from([...id(0x18538067), ...size(lengthOf(body))]), ...body];
}
