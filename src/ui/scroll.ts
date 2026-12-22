/**
 * Brings a part of a box that scrolls into its middle, unless it is well in view. With `isNew` it stands there at once.
 * Both ways go in one call, because a second one would stop the first, and by distances, which also count from right to left.
 */
export function bring(box: Element, part: Element, { x, y }: { x: number; y?: number }, isNew = false) {
  const [outer, inner] = [box.getBoundingClientRect(), part.getBoundingClientRect()];
  const aside = isNew || inner.left < outer.left + x || inner.right > outer.right - x;
  const above = y !== undefined && (isNew || inner.top < outer.top + y || inner.bottom > outer.bottom - y);
  if (!aside && !above) return;
  box.scrollBy({
    left: aside ? (inner.left + inner.right - outer.left - outer.right) / 2 : 0,
    top: above ? (inner.top + inner.bottom - outer.top - outer.bottom) / 2 : 0,
    behavior: isNew || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

/** Near the upper or lower edge of its stage, a long page moves on under what is being dragged there from `start`. */
export function moveOn(stage: HTMLElement, y: number, start: number) {
  const { top, bottom } = stage.getBoundingClientRect();
  if (y > bottom - 30 && y > start) stage.scrollTop += 16;
  else if (y < top + 30 && y < start) stage.scrollTop -= 16;
}
