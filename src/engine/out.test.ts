import { describe, expect, it } from "vitest";
import { embedCode, tidyAddress } from "./embed";
import { frameTimes, wrap } from "./film";
import { isNeeded, ranges } from "./fonts";
import { mp4 } from "./mp4";
import { contentRule, pageOf } from "./page";
import { averages, grid, titleOf } from "./pictures";
import type { Show } from "./player";
import { webm } from "./webm";

const words = { next: "Next", again: "Start again", back: "Back", play: "Play", pause: "Pause", full: "Full screen", count: "{at} of {all}", route: "Stops", picture: "Picture: {title}", goTo: "Go to {title}", stop: "Stop {number}", whole: "Whole", near: "Closer", arrived: "You have arrived", opens: "opens in a new tab", needsScript: "Needs <JavaScript>" };
const show: Show = {
  title: `</title><script>alert("1")</script>`,
  lang: "ar",
  right: true,
  look: "signpost",
  ground: "light",
  accent: "#ffc400",
  sign: "#0b4fc4",
  frame: "None",
  delay: 4,
  zoom: 1.2,
  dim: 0.3,
  pointer: true,
  line: true,
  stops: [{ id: "a", src: "data:image/png;base64,AAAA", w: 10, h: 10, title: "</script><!-- <b>\u2028", note: "", spots: [] }],
};

describe("the HTML file", () => {
  const page = pageOf(show, words, "@font-face{}");
  it("treats every text as text", () => {
    expect(page).not.toContain("<script>alert");
    expect(page.match(/<script>/g)).toHaveLength(1);
    expect(page.match(/<\/script>/g)).toHaveLength(1);
    expect(page).not.toContain("<b>");
    expect(page).toContain("Needs &#60;JavaScript&#62;");
  });
  it("forbids itself to load anything and says so before anything else", () => {
    expect(contentRule).toContain("default-src 'none'");
    expect(page.indexOf(contentRule)).toBeLessThan(page.indexOf("<style>"));
    expect(page.replace(/http:\/\/www\.w3\.org\/2000\/svg/g, "")).not.toMatch(/(src|href)=["']?https?:/);
  });
  it("reads from right to left when its language does", () => {
    expect(page).toContain('<html lang="ar" dir="rtl">');
  });
  it("holds a script that can be read", () => {
    const script = /<script>([\s\S]*)<\/script>/.exec(page)?.[1] ?? "";
    expect(() => new Function(script)).not.toThrow();
  });
});

describe("the embed code", () => {
  it("escapes what stands in it", () => {
    const code = embedCode({ title: `"Tour" <1>`, source: { page: `<p class="a">&amp;</p>` }, shape: "phone", width: 389.6 });
    expect(code).toContain('title="&quot;Tour&quot; &lt;1&gt;"');
    expect(code).toContain('srcdoc="&lt;p class=&quot;a&quot;&gt;&amp;amp;&lt;/p&gt;"');
    expect(code).toContain("max-width:390px;aspect-ratio:9/16");
  });
  it("completes an address", () => {
    expect([" example.com/a ", "/tour.html", "http://a.b", ""].map(tidyAddress)).toEqual(["https://example.com/a", "/tour.html", "http://a.b", ""]);
  });
});

describe("letters in the file", () => {
  it("are packed only for the scripts that occur", () => {
    expect(ranges("U+0-FF, U+131, U+4??")).toEqual([
      [0, 255],
      [0x131, 0x131],
      [0x400, 0x4ff],
    ]);
    expect(isNeeded("U+0000-00FF", "Grüße")).toBe(true);
    expect(isNeeded("U+0400-04FF", "Grüße")).toBe(false);
    expect(isNeeded("U+0400-04FF", "Привет")).toBe(true);
  });
});

describe("the video", () => {
  const packets = [0, 40, 2000, 2040].map((time, index) => ({ data: new Uint8Array([index, 1, 2]), time, key: index % 2 === 0 }));
  const clip = { width: 640, height: 400, length: 4000, packets };
  const bytes = (parts: Uint8Array[]) => Buffer.concat(parts);
  it("draws many pictures while something moves and few while people read", () => {
    const times = frameTimes({ seconds: 8, stops: [{ at: 0, from: 0, to: 8000 }] });
    expect(times[0]).toEqual({ time: 0, key: true });
    expect(times.every(({ time }, index) => index === 0 || time > times[index - 1].time)).toBe(true);
    expect(times.at(-1)?.time).toBeLessThan(8000);
    expect(times.filter(({ time }) => time > 2000 && time < 7000).length).toBeLessThan(14);
  });
  it("breaks long texts, also those without spaces", () => {
    const measure = (text: string) => text.length;
    expect(wrap("one two three", 7, measure)).toEqual(["one two", "three"]);
    expect(wrap("水をやってください", 4, measure).every((row) => row.length <= 4)).toBe(true);
    expect(wrap("a\n\nb", 9, measure)).toEqual(["a", "", "b"]);
    expect(wrap("unbreakable", 3, measure)).toEqual(["unbreakable"]);
  });
  it("is written as WebM with an index", () => {
    const file = bytes(webm(clip, "V_VP9"));
    expect(file.subarray(0, 4).toString("hex")).toBe("1a45dfa3");
    expect(file.includes("V_VP9")).toBe(true);
    expect(file.includes(Buffer.from([0x1c, 0x53, 0xbb, 0x6b]))).toBe(true);
    for (const packet of packets) expect(file.includes(Buffer.from(packet.data))).toBe(true);
  });
  it("is written as MP4 whose table points at the pictures", () => {
    const file = bytes(mp4(clip, new Uint8Array([1, 2, 3])));
    expect(file.subarray(4, 8).toString()).toBe("ftyp");
    const table = file.indexOf("stco");
    const count = file.readUInt32BE(table + 8);
    expect(count).toBe(packets.length);
    packets.forEach((packet, index) => {
      const from = file.readUInt32BE(table + 12 + index * 4);
      expect([...file.subarray(from, from + 3)]).toEqual([...packet.data]);
    });
  });
});

describe("pictures", () => {
  it.each([
    ["03 - Send a message.png", "Send a message"],
    ["order_form.final.jpg", "order form.final"],
    ["Screenshot 2026-05-04 at 10.12.33.png", ""],
    ["IMG_2041.PNG", ""],
    ["image.png", ""],
    ["2 plants.png", "2 plants"],
  ])("named %s are called “%s”", (name, title) => {
    expect(titleOf(name)).toBe(title);
    // Among numbered files the number only says which one comes first.
    expect(titleOf("3 Pay.png")).toBe("3 Pay");
    expect(titleOf("3 Pay.png", true)).toBe("Pay");
    expect(titleOf("12.png", true)).toBe("");
  });
  it("keep nothing readable under a cover", () => {
    // Black and white stripes, two pixels wide: the finest letters are not finer.
    const [w, h] = [120, 40];
    const data = new Uint8ClampedArray(w * h * 4).map((_, index) => (index % 4 === 3 ? 255 : Math.floor(((index / 4) % w) / 2) % 2 ? 255 : 0));
    const { columns, rows } = grid(w, h);
    expect(w / columns).toBeGreaterThanOrEqual(16);
    const cells = averages(data, w, h, columns, rows);
    const reds = Array.from({ length: columns * rows }, (_, cell) => cells[cell * 4]);
    expect(Math.max(...reds) - Math.min(...reds)).toBeLessThanOrEqual(34);
    expect(new Set(cells.filter((_, index) => index % 4 !== 3).map((value) => value % 17))).toEqual(new Set([0]));
  });
});
