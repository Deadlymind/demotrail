// The code that puts a tour on somebody's own page.

export const shapes = {
  wide: { w: 16, h: 10, width: 960 },
  square: { w: 1, h: 1, width: 720 },
  phone: { w: 9, h: 16, width: 390 },
} as const;
export type Shape = keyof typeof shapes;

const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type EmbedOptions = {
  title: string;
  /** Where the file lives, or the whole file itself. */
  source: { address: string } | { page: string };
  shape: Shape;
  /** The most room the tour takes, in pixels. It shrinks with the page around it. */
  width: number;
};

export function embedCode({ title, source, shape, width }: EmbedOptions): string {
  const { w, h } = shapes[shape];
  const from = "address" in source ? `src="${attribute(source.address)}"` : `srcdoc="${attribute(source.page)}"`;
  return `<iframe ${from} title="${attribute(title)}" loading="lazy" allow="fullscreen" style="display:block;width:100%;max-width:${Math.round(width)}px;aspect-ratio:${w}/${h};border:0"></iframe>`;
}

/** Adds what people leave out when they type an address. */
export function tidyAddress(text: string): string {
  const address = text.trim();
  if (!address) return "";
  return /^(https?:)?\/\//i.test(address) || address.startsWith("/") || address.startsWith("./") ? address : `https://${address}`;
}
