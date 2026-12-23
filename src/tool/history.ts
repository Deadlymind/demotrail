import type { Trail } from "./trail";

export type Session = { trail: Trail; sample: boolean; at: number; pin: number };
export type History = {
  past: Session[];
  current: Session;
  future: Session[];
  group?: string;
};

export function initial(trail: Trail, sample = false): History {
  return { past: [], current: { trail, sample, at: 0, pin: 0 }, future: [] };
}

export function record(history: History, next: Session, group?: string): History {
  const past = group && history.group === group
    ? history.past
    : [...history.past.slice(-59), history.current];
  return { past, current: next, future: [], group };
}

export function travel(history: History, redo = false): History {
  const { current, past, future } = history;
  const next = (redo ? future : past).at(-1);
  if (!next) return history;
  return {
    past: redo ? [...past, current] : past.slice(0, -1),
    current: next,
    future: redo ? future.slice(0, -1) : [...future, current],
  };
}
