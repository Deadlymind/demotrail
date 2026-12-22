"use client";
import { type RefObject, useEffect, useRef } from "react";
import type { Tour } from "./useTour";

type Page = {
  /** The page is there in its full height. Pictures that fit never scroll. */
  ready: boolean;
  /** How far down the chosen marker or cover is, in percent. */
  chosen: number | undefined;
  /** Where another stop opens. */
  first: number;
  /** Something is being dragged, and the page must not move under it. */
  isHeld: () => boolean;
};

/**
 * Scrolls a page captured from top to bottom in the editor: to what is chosen
 * on it, and back to the same part when markers and covers take turns.
 * Returns what has to happen when the visitor scrolls.
 */
export function useLongPage(room: RefObject<HTMLElement | null>, { at, seen }: Tour, { ready, chosen, first, isHeld }: Page): () => void {
  const opened = useRef(-1);
  const remember = () => {
    const box = room.current;
    if (box && ready) seen.current = { at, y: ((box.scrollTop + box.clientHeight / 2) / box.scrollHeight) * 100, high: (box.clientHeight / box.scrollHeight) * 100 };
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: only another stop, or another place of what is chosen, moves the page
  useEffect(() => {
    const box = room.current;
    if (!ready) opened.current = -1;
    if (!box || !ready || isHeld()) return;
    const show = (y: number) => {
      box.scrollTop = (y / 100) * box.scrollHeight - box.clientHeight / 2;
    };
    if (opened.current !== at) show(seen.current.at === at ? seen.current.y : first);
    opened.current = at;
    if (chosen !== undefined) {
      const y = (chosen / 100) * box.scrollHeight - box.scrollTop;
      if (y < 24 || y > box.clientHeight - 24) show(chosen);
    }
    remember();
  }, [at, ready, chosen]);
  return remember;
}
