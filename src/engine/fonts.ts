// Finds the road sign letters that a tour needs and packs them into its file.

type Face = { url: string; range: string; weight: string };

/** "U+0-FF, U+131" to pairs of numbers. */
export function ranges(text: string): [number, number][] {
  return text
    .split(",")
    .map((part) => part.trim().replace(/^u\+/i, ""))
    .filter(Boolean)
    .map((part): [number, number] => {
      if (part.includes("?")) return [Number.parseInt(part.replaceAll("?", "0"), 16), Number.parseInt(part.replaceAll("?", "f"), 16)];
      const [from, to = from] = part.split("-");
      return [Number.parseInt(from, 16), Number.parseInt(to, 16)];
    });
}

export const isNeeded = (range: string, text: string): boolean => {
  const list = ranges(range);
  return [...new Set(text)].some((sign) => list.some(([from, to]) => (sign.codePointAt(0) as number) >= from && (sign.codePointAt(0) as number) <= to));
};

function faces(family: string): Face[] {
  const list: Face[] = [];
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // A sheet from somewhere else keeps its rules to itself.
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSFontFaceRule) || rule.style.getPropertyValue("font-family").replace(/["']/g, "") !== family) continue;
      const source = /url\(["']?([^"')]+)["']?\)/.exec(rule.style.getPropertyValue("src"))?.[1];
      if (source) list.push({ url: new URL(source, sheet.href ?? location.href).href, range: rule.style.getPropertyValue("unicode-range") || "U+0-10FFFF", weight: rule.style.getPropertyValue("font-weight") || "400" });
    }
  }
  return list;
}

/** The name the page itself uses for its letters. */
export function pageFont(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--font-overpass").split(",")[0].trim().replace(/["']/g, "") || "Overpass";
}

const base64 = async (response: Response) => {
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
};

/** `@font-face` rules with the letters inside, for the scripts that occur in the text. */
export async function packLetters(text: string): Promise<string> {
  const needed = faces(pageFont()).filter((face) => isNeeded(face.range, text));
  const packed = await Promise.all(
    needed.map(async (face) => {
      const response = await fetch(face.url);
      if (!response.ok) return "";
      return `@font-face{font-family:"Tour";font-weight:${face.weight};font-display:swap;src:url(data:font/woff2;base64,${await base64(response)}) format("woff2");unicode-range:${face.range}}\n`;
    }),
  );
  return packed.join("");
}
