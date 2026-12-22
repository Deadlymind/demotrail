import { addSpot, freePlace, setSpot, type Spot, type Trail, theEnd } from "./trail";
import { type Fault, goal, goesOnByItself, lead } from "./ways";

// One click puts right what the map complains about. No repair takes a road
// away, so the list gets shorter with every one of them.

/** A new marker where there is room for it. */
const mark = (trail: Trail, from: number, spot: Pick<Spot, "label" | "target">): Trail => addSpot(trail, from, { ...freePlace(trail.screens[from].spots), ...spot });

/**
 * A new road from one stop to another, or out of the tour. A stop that people
 * left with the "Next" button gets a marker for that road first: with a marker
 * that leads somewhere else, "Next" would follow that one.
 */
export function openRoad(trail: Trail, from: number, spot: Pick<Spot, "label" | "target">): Trail {
  const { screens } = trail;
  const next = goesOnByItself(screens, from) && from < screens.length - 1 && goal(screens, from, spot.target) !== from + 1;
  return mark(next ? mark(trail, from, { label: "", target: "" }) : trail, from, spot);
}

/** The tour without this fault. `finish` is what stands beside a marker that leads out. */
export function repair(trail: Trail, fault: Fault, finish: string): Trail {
  const { screens } = trail;
  const { at } = fault;
  if (fault.kind === "lost") return openRoad(trail, fault.from, { label: "", target: screens[at].id });
  if (fault.kind === "circle") return openRoad(trail, at, { label: finish, target: theEnd });
  // It leads where "Next" leads already, so the main way stays the main way.
  const to = lead(screens, at);
  return setSpot(trail, at, fault.pin, { target: to < 0 ? theEnd : to === at + 1 ? "" : screens[to].id });
}
