"use client";
import { useSyncExternalStore } from "react";

const query = "(max-width: 860px)";
const listen = (tell: () => void) => {
  const list = matchMedia(query);
  list.addEventListener("change", tell);
  return () => list.removeEventListener("change", tell);
};

/** True on phones and in narrow windows, where the editor stands in one column. The same limit as in workspace.css. */
export const useNarrow = (): boolean =>
  useSyncExternalStore(
    listen,
    () => matchMedia(query).matches,
    () => false,
  );
