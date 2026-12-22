/** Near the upper or lower edge of its stage, a long page moves on under what is being dragged there from `start`. */
export function moveOn(stage: HTMLElement, y: number, start: number) {
  const { top, bottom } = stage.getBoundingClientRect();
  if (y > bottom - 30 && y > start) stage.scrollTop += 16;
  else if (y < top + 30 && y < start) stage.scrollTop -= 16;
}
