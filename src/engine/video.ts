import { type Film, frameTimes } from "./film";
import { mp4 } from "./mp4";
import { TrailError } from "./trail";
import { type Packet, webm } from "./webm";

// Turns a film into a file with the encoder of the browser. Pictures are drawn
// as fast as the encoder takes them, not in the time they will be shown.

export type VideoKind = "webm" | "mp4";

const codecs: Record<VideoKind, { codec: string; name: "V_VP9" | "V_VP8" | "avc" }[]> = {
  webm: [
    { codec: "vp09.00.41.08", name: "V_VP9" },
    { codec: "vp8", name: "V_VP8" },
  ],
  mp4: [
    { codec: "avc1.64002a", name: "avc" },
    { codec: "avc1.4d002a", name: "avc" },
    { codec: "avc1.42002a", name: "avc" },
  ],
};

async function choose(kind: VideoKind, width: number, height: number) {
  if (typeof VideoEncoder === "undefined") return null;
  for (const { codec, name } of codecs[kind]) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate: Math.round(width * height * 5), framerate: 60, latencyMode: "quality", ...(name === "avc" ? { avc: { format: "avc" } } : {}) };
    const answer = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (answer?.supported) return { config, name };
  }
  return null;
}

/** The kinds of video this browser can make, the one that opens in most places first. */
export async function videoKinds(width = 1280, height = 720): Promise<VideoKind[]> {
  const list: VideoKind[] = [];
  for (const kind of ["mp4", "webm"] as const) if (await choose(kind, width, height)) list.push(kind);
  return list;
}

/** Lets the page breathe. In a tab that nobody sees, timers nearly stand still, but messages do not. */
function rest(): Promise<void> {
  const { port1, port2 } = new MessageChannel();
  return new Promise((done) => {
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(null);
  });
}

export type VideoOptions = { kind: VideoKind; onProgress?: (part: number) => void; signal?: AbortSignal };

export async function record(film: Film, { kind, onProgress, signal }: VideoOptions): Promise<Blob> {
  const chosen = await choose(kind, film.width, film.height);
  if (!chosen) throw new TrailError("This browser cannot make this kind of video. Try the other kind, or Chrome or Edge.");
  const board = document.createElement("canvas");
  board.width = film.width;
  board.height = film.height;
  const pen = board.getContext("2d", { alpha: false });
  if (!pen) throw new TrailError("This browser has no room left for pictures. Close other tabs and try again.");

  const packets: Packet[] = [];
  let settings: Uint8Array | null = null;
  let failure: unknown = null;
  const encoder = new VideoEncoder({
    output(chunk, extra) {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push({ data, time: chunk.timestamp / 1000, key: chunk.type === "key" });
      const description = extra?.decoderConfig?.description;
      if (description && !settings) settings = description instanceof ArrayBuffer ? new Uint8Array(description.slice(0)) : new Uint8Array((description as Uint8Array).buffer.slice((description as Uint8Array).byteOffset, (description as Uint8Array).byteOffset + description.byteLength) as ArrayBuffer);
    },
    error(problem) {
      failure = problem;
    },
  });
  /** Until the encoder has taken a picture, or a moment later in a browser that does not say so. */
  const taken = () =>
    new Promise<void>((done) => {
      const timer = setTimeout(done, 20);
      const go = () => {
        clearTimeout(timer);
        done();
      };
      encoder.addEventListener("dequeue", go, { once: true });
    });
  try {
    encoder.configure(chosen.config);
    const times = frameTimes(film);
    let rested = performance.now();
    for (const [index, { time, key }] of times.entries()) {
      signal?.throwIfAborted();
      if (failure) throw failure;
      film.draw(pen, time);
      const frame = new VideoFrame(board, { timestamp: Math.round(time * 1000) });
      encoder.encode(frame, { keyFrame: key });
      frame.close();
      // The page stays usable, and the encoder catches up.
      if (encoder.encodeQueueSize > 6 || performance.now() - rested > 24) {
        onProgress?.(index / times.length);
        await rest();
        while (encoder.encodeQueueSize > 6 && !failure && !signal?.aborted) await taken();
        rested = performance.now();
      }
    }
    await encoder.flush();
    if (failure) throw failure;
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
  onProgress?.(1);
  const clip = { width: film.width, height: film.height, length: film.seconds * 1000, packets };
  if (chosen.name === "avc") {
    if (!settings) throw new TrailError("This browser cannot make this kind of video. Try the other kind, or Chrome or Edge.");
    return new Blob(mp4(clip, settings) as BlobPart[], { type: "video/mp4" });
  }
  return new Blob(webm(clip, chosen.name) as BlobPart[], { type: "video/webm" });
}
