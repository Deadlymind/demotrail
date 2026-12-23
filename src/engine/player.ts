import type { Layout, Point, Size, Stage, View } from "./stage";
import type { Ways } from "./ways";

// The player: the picture, the markers, the travelling pointer and the signs.
// It needs no framework and nothing from outside the function, because its
// source text is written into every exported tour. The home page and the
// editor run the very same function.

export type Stop = {
  id: string;
  src: string;
  w: number;
  h: number;
  title: string;
  note: string;
  /** Closer or further away than the rest of the tour. */
  zoom?: number;
  spots: { x: number; y: number; label: string; target: string }[];
};
/** A tour that is ready to be shown: covers are burnt in, notes for the presenter are gone. */
export type Show = {
  title: string;
  lang: string;
  right: boolean;
  look: string;
  ground: string;
  accent: string;
  sign: string;
  frame: string;
  delay: number;
  zoom: number;
  dim: number;
  pointer: boolean;
  line: boolean;
  stops: Stop[];
};
export type PlayerWords = {
  /** "Next" on the way, "Start again" at the end. */
  next: string;
  again: string;
  back: string;
  play: string;
  pause: string;
  full: string;
  /** "{at} of {all}" */
  count: string;
  route: string;
  picture: string;
  /** "Go to {title}" */
  goTo: string;
  /** "Stop {number}" for a stop without a title. */
  stop: string;
  whole: string;
  near: string;
  arrived: string;
  /** Read out for links that open in a new tab. */
  opens: string;
};
export type PlayerState = { at: number; route: number[]; place: number; playing: boolean; ended: boolean };
export type PlayerOptions = {
  controls?: boolean;
  line?: boolean;
  /** Arrow keys work everywhere on the page, not only inside the player. */
  keys?: boolean;
  start?: number;
  /** Always the whole picture, also on a narrow screen. */
  whole?: boolean;
  /** The first stop stands there at once, without the pointer coming in. */
  still?: boolean;
  /** How far picture and signs stay away from the two ends, in pixels. */
  side?: number;
  /** False where the words of a stop stand somewhere else. The picture has all the room then. */
  sign?: boolean;
  onChange?: (state: PlayerState) => void;
};
export type Player = {
  go: (to: number) => void;
  next: () => void;
  back: () => void;
  play: (on: boolean) => void;
  state: () => PlayerState;
  /** Shows a changed tour at once, at the same stop or at another one. */
  update: (show: Show, to?: number) => void;
  /** The place on the picture under a point of the window, in percent. Null outside, unless `anywhere` is set. */
  locate: (x: number, y: number, anywhere?: boolean) => Point | null;
  destroy: () => void;
};

export function makePlayer(stage: Stage, ways: Ways) {
  return function player(root: HTMLElement, first: Show, words: PlayerWords, options: PlayerOptions = {}): Player {
    const doc = root.ownerDocument;
    const win = doc.defaultView as Window & typeof globalThis;
    const space = "http://www.w3.org/2000/svg";
    const calm = win.matchMedia("(prefers-reduced-motion: reduce)");
    const off = new AbortController();
    const listen = { signal: off.signal };

    const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, parent?: Element, text?: string): HTMLElementTagNameMap[K] => {
      const element = doc.createElement(tag);
      element.className = name;
      if (text !== undefined) element.textContent = text;
      parent?.append(element);
      return element;
    };
    const draw = (tag: string, attributes: Record<string, string | number>, parent: Element): SVGElement => {
      const element = doc.createElementNS(space, tag) as SVGElement;
      for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
      parent.append(element);
      return element;
    };
    const icons = {
      back: "M14.5 5.5L8 12l6.5 6.5",
      next: "M9.5 5.5L16 12l-6.5 6.5",
      play: "M8 5.2v13.6L19 12Z",
      pause: "M8 5v14M16 5v14",
      again: "M5 12a7 7 0 1 0 2.3-5.2M7.5 3v4h4",
      full: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
      out: "M9 6h9v9M18 6L7 17",
      whole: "M4 7h16v10H4Z",
      near: "M10.5 4.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M15 15l5 5",
    };
    const icon = (name: keyof typeof icons, parent: Element) => {
      const picture = draw("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", class: `dt-icon dt-icon-${name}` }, parent);
      draw("path", { d: icons[name] }, picture);
      return picture;
    };
    const button = (name: string, label: string, sign: keyof typeof icons, parent: Element, act: () => void) => {
      const element = make("button", `dt-button ${name}`, parent);
      element.type = "button";
      icon(sign, element);
      make("span", "", element, label);
      element.addEventListener("click", act, listen);
      return element;
    };
    const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));

    let show = first;
    let at = stage.clamp(options.start ?? 0, 0, first.stops.length - 1);
    let route = [at];
    let playing = false;
    let ended = false;
    let whole = options.whole ?? false;
    let frame = 0;
    let timer = 0;
    let width = 0;
    let height = 0;
    /** Where camera and pointer are right now, so an interrupted way goes on from there. */
    let view: View | null = null;
    let hand: Point | null = null;
    /** The size of the picture that view belongs to, and the place of the picture that is going away. */
    let shown: Size | null = null;
    let leaving: (Size & { left: number; top: number }) | null = null;

    root.classList.add("dt");
    root.replaceChildren();
    const lineBox = options.line === false ? null : make("nav", "dt-line", root);
    const scene = make("div", "dt-stage", root);
    const windowBox = make("div", "dt-window", scene);
    const bar = make("div", "dt-bar", windowBox);
    for (let index = 0; index < 3; index += 1) make("i", "", bar);
    make("b", "", bar);
    const glass = make("div", "dt-glass", windowBox);
    const old = make("img", "dt-picture dt-old", glass);
    const picture = make("img", "dt-picture", glass);
    old.alt = "";
    old.hidden = true;
    old.setAttribute("aria-hidden", "true");
    old.draggable = false;
    picture.draggable = false;
    const shade = draw("svg", { class: "dt-shade", "aria-hidden": "true" }, glass);
    // A mask, because the lights of two markers may overlap.
    const maskName = `dt-${Math.random().toString(36).slice(2)}`;
    const mask = draw("mask", { id: maskName }, shade);
    draw("rect", { width: "100%", height: "100%", fill: "#fff" }, mask);
    const lights = draw("g", {}, mask);
    draw("rect", { width: "100%", height: "100%", mask: `url(#${maskName})` }, shade);
    const leader = draw("svg", { class: "dt-leader", "aria-hidden": "true" }, scene);
    const leaderPaths = [draw("path", {}, leader), draw("path", {}, leader)];
    const sign = make("div", "dt-sign", scene);
    const plate = draw("svg", { class: "dt-plate", "aria-hidden": "true" }, sign);
    const plateShape = draw("path", { class: "dt-plate-shape" }, plate);
    const plateLine = draw("path", { class: "dt-plate-line" }, plate);
    const body = make("div", "dt-body", sign);
    const text = make("div", "dt-text", body);
    text.setAttribute("aria-live", "polite");
    const heading = make("p", "dt-title", text);
    const note = make("p", "dt-note", text);
    const list = make("div", "dt-directions", body);
    const marks = make("div", "dt-marks", scene);
    const pointer = draw("svg", { class: "dt-pointer", viewBox: "0 0 28 32", "aria-hidden": "true" }, scene);
    draw("path", { d: "M3 2.5V25.5L9 20.2L12.8 29L17.6 26.9L13.8 18.3L22 17.6Z" }, pointer);
    const reach = button("dt-reach", words.whole, "whole", scene, () => {
      whole = !whole;
      settle();
    });
    const goal = make("div", "dt-goal", scene);
    const goalPlate = make("div", "dt-goal-plate", goal);
    make("p", "dt-title", goalPlate, words.arrived);
    button("dt-main", words.again, "again", goalPlate, () => go(0, true));

    const controls = options.controls === false ? null : make("div", "dt-controls", root);
    const count = controls && make("p", "dt-count");
    const backButton = controls && button("dt-back", words.back, "back", controls, () => back());
    const playButton = controls && button("dt-play", words.play, "play", controls, () => play(!playing));
    if (controls && doc.fullscreenEnabled) button("dt-full", words.full, "full", controls, () => void (doc.fullscreenElement ? doc.exitFullscreen() : root.requestFullscreen().catch(() => undefined)));
    if (controls && count) controls.append(count);
    const nextButton = controls && button("dt-next dt-main", words.next, "next", controls, () => next());

    const stopName = (index: number) => show.stops[index].title || fill(words.stop, { number: index + 1 });
    /** The way so far, and the main way from here on. */
    const wayAhead = () => {
      const further = ways.ahead(show.stops, at).slice(1);
      const again = further.findIndex((index) => route.includes(index));
      return again < 0 ? further : further.slice(0, again);
    };

    /** Names below the stations where there is room. A line of very many stations is only a line. */
    const crowd = (track: Element | null | undefined, stations: number) => {
      track?.toggleAttribute("data-names", width / stations > 118);
      track?.toggleAttribute("data-many", width / stations < 25);
    };

    let layout: Layout;

    /** Measures the sign and puts everything in its place. */
    function arrange(): Layout {
      const speaks = options.sign !== false && show.stops.some(({ title, note, spots }) => title || note || spots.length > 1 || spots.some(({ label }) => label));
      const plan = { width, height, stop: show.stops[at], look: show.look, frame: show.frame, zoom: show.stops[at].zoom ?? show.zoom, signW: 0, signH: 0, whole, right: show.right, words: speaks, side: options.side };
      const most = stage.signRoom(plan);
      const isBelow = stage.isNarrow(plan);
      const isSlim = stage.isSlim(width);
      root.toggleAttribute("data-narrow", isSlim);
      root.toggleAttribute("data-tiny", width < 330);
      // Where the words of a language do not fit beside each other, the signs stand alone, as on a phone.
      controls?.removeAttribute("data-signs");
      if (controls && !isSlim && [controls, ...controls.children].some((part) => part.scrollWidth > part.clientWidth + 1)) controls.setAttribute("data-signs", "");
      sign.style.maxWidth = `${most}px`;
      sign.style.width = isBelow ? `${width}px` : "";
      // Long texts and long lists scroll on their sign instead of running off the screen.
      const high = isBelow ? height * 0.5 : height - 16;
      sign.toggleAttribute("data-long", false);
      const isTall = sign.offsetHeight > high;
      sign.toggleAttribute("data-long", isTall);
      sign.style.setProperty("--dt-high", `${high}px`);
      for (const [name, value] of Object.entries({ tabindex: "0", role: "group", "aria-label": stopName(at) })) {
        if (isTall) body.setAttribute(name, value);
        else body.removeAttribute(name);
      }
      if (!sign.hasAttribute("data-empty")) [plan.signW, plan.signH] = [sign.offsetWidth, sign.offsetHeight];
      const made = stage.arrange(plan);
      const { left, top, w, h, bar: over, edge } = made;
      reach.hidden = !made.cropped || !!options.whole;
      reach.style.top = `${top + h - 52}px`;
      // On the picture, or beside it when it is too slim to carry a button.
      const beyond = show.right ? left : width - left - w;
      reach.style.insetInlineEnd = `${Math.max(4, w < 200 ? beyond - 56 : beyond + 8)}px`;
      windowBox.style.cssText = `left:${left - edge}px;top:${top - over - edge}px;width:${w + 2 * edge}px;height:${h + over + 2 * edge}px;--dt-bar:${over}px;--dt-edge:${edge}px`;
      return made;
    }

    /** Puts everything where it belongs after this many milliseconds. */
    function paint(time: number, from: View | null, hold: Point | null) {
      const stop = show.stops[at];
      const part = stage.moment(time);
      const { left, top, w, h, to, points, stand, light } = layout;
      const now = from ? stage.between(from, to, part.camera) : to;
      view = now;
      shown = stop;
      const put = (image: HTMLImageElement, size: { w: number; h: number }) => {
        image.style.width = `${size.w}px`;
        image.style.height = `${size.h}px`;
        image.style.transform = `translate(${now.x}px,${now.y}px) scale(${now.scale})`;
      };
      put(picture, stop);
      picture.style.opacity = String(old.hidden ? 1 : part.swap);
      if (!old.hidden && leaving) {
        // A picture of the same shape moves along with the new one. Any other stays where it was.
        if (stage.isAlike(leaving, stop)) {
          old.style.width = `${stop.w}px`;
          old.style.height = `${stop.h}px`;
          old.style.transform = picture.style.transform;
        } else old.style.translate = `${leaving.left - left}px ${leaving.top - top}px`;
        if (part.swap === 1) old.hidden = true;
      }
      const live = stop.spots.map((spot) => ({ x: left + now.x + (spot.x / 100) * stop.w * now.scale, y: top + now.y + (spot.y / 100) * stop.h * now.scale }));
      [...marks.children].forEach((mark, index) => {
        const point = live[index];
        if (!point) return;
        const inside = point.x > left - 2 && point.x < left + w + 2 && point.y > top - 2 && point.y < top + h + 2;
        (mark as HTMLElement).style.cssText = `transform:translate(${point.x}px,${point.y}px) scale(${0.4 + 0.6 * part.mark});opacity:${inside ? part.mark : 0}`;
      });
      shade.style.opacity = String(points.length ? stage.shadeOf(show.look, show.dim) * part.dim : 0);
      while (lights.children.length > live.length) lights.lastElementChild?.remove();
      live.forEach(({ x, y }, index) => {
        const hole = lights.children[index] ?? draw("circle", {}, lights);
        for (const [name, value] of Object.entries({ cx: x - left, cy: y - top, r: light })) hole.setAttribute(name, String(value));
      });
      const target = points[0];
      if (show.pointer && target) {
        const start = hold ?? { x: left + w * 0.62, y: top + h * 0.94 };
        const aim = { x: target.x + 5, y: target.y + 6 };
        hand = stage.travel(start.x, start.y, aim.x, aim.y, part.pointer);
        const press = part.mark > 0 && part.mark < 1 ? 0.86 : 1;
        pointer.style.cssText = `transform:translate(${hand.x - 3}px,${hand.y - 2.5}px) scale(${press});opacity:${hold ? 1 : part.pointer}`;
      } else {
        hand = null;
        pointer.style.opacity = "0";
      }
      if (stand) {
        const { left: x, top: y, side } = stand;
        const away = (1 - part.sign) * 10;
        sign.style.transform = `translate(${x + (side === "right" ? away : side === "left" ? -away : 0)}px,${y + (side === "bottom" || side === "none" ? away : side === "top" ? -away : 0)}px)`;
        sign.style.opacity = String(part.sign);
        sign.style.visibility = part.sign ? "visible" : "hidden";
      }
      // The line runs from the marker to its sign.
      const line = stand?.line;
      leader.style.opacity = line && target && part.sign ? "1" : "0";
      if (line && target) for (const path of leaderPaths) path.setAttribute("d", `M${target.x} ${target.y}L${target.x + (line.x - target.x) * part.sign} ${target.y + (line.y - target.y) * part.sign}`);
    }

    function shape() {
      const { stand, signW, signH } = layout;
      if (!stand) return;
      const { shape: outline, line } = stage.outline(show.look, stand.side, signW, signH, stand.tip);
      plateShape.setAttribute("d", outline);
      plateLine.setAttribute("d", line);
    }

    const end = () => {
      win.cancelAnimationFrame(frame);
      frame = 0;
    };
    /** Goes straight to the final picture, for example after a change of size. */
    function settle() {
      end();
      if (!width) return;
      layout = arrange();
      shape();
      old.hidden = true;
      reach.lastElementChild!.textContent = reach.title = whole ? words.near : words.whole;
      root.toggleAttribute("data-whole", whole);
      paint(stage.passage, null, null);
      wait();
    }
    function run() {
      end();
      if (!width) return;
      const last = view && shown ? { view, w: shown.w, h: shown.h } : null;
      const hold = hand;
      layout = arrange();
      shape();
      if (calm.matches) return settle();
      const stop = show.stops[at];
      const from = last || stage.isLong(stop) ? stage.depart(last, stop, layout) : null;
      const start = win.performance.now();
      const step = (now: number) => {
        const time = now - start;
        paint(time, from, hold);
        if (time < stage.passage) frame = win.requestAnimationFrame(step);
        else {
          frame = 0;
          wait();
        }
      };
      paint(0, from, hold);
      frame = win.requestAnimationFrame(step);
    }

    /** While the tour plays by itself, the ring around the marker shows how long it stays. */
    function wait() {
      win.clearTimeout(timer);
      root.toggleAttribute("data-playing", playing && !ended);
      if (!playing || ended) return;
      const stop = show.stops[at];
      const seconds = stage.pace(`${stop.title} ${stop.note} ${stop.spots.length > 1 ? stop.spots.map((spot) => spot.label).join(" ") : ""}`, show.delay);
      root.style.setProperty("--dt-stay", `${seconds}s`);
      timer = win.setTimeout(() => {
        if (ways.lead(show.stops, at) < 0) play(false);
        else next();
      }, seconds * 1000);
    }

    const state = (): PlayerState => {
      const ahead = wayAhead();
      return { at, route: [...route, ...ahead], place: route.length - 1, playing, ended };
    };

    const dirOf = (text: string) => (stage.runsRight(text, show.right) ? "rtl" : "ltr");
    function directions(stop: Stop) {
      const several = stop.spots.length > 1;
      marks.replaceChildren();
      list.replaceChildren();
      stop.spots.forEach((spot, index) => {
        const to = ways.goal(show.stops, at, spot.target);
        const isLink = to === -2;
        const name = ways.caption(show.stops, at, spot, words);
        const build = (className: string, parent: Element) => {
          const element = isLink ? make("a", className, parent) : make("button", className, parent);
          if (element instanceof win.HTMLAnchorElement) {
            element.href = spot.target;
            element.target = "_blank";
            element.rel = "noopener noreferrer";
          } else {
            element.type = "button";
            element.addEventListener("click", () => (to < 0 ? finish() : go(to)), listen);
          }
          return element;
        };
        const number = new Intl.NumberFormat(show.lang).format(index + 1);
        const mark = build("dt-mark", marks);
        mark.setAttribute("aria-label", `${several ? `${number}. ` : ""}${name}${isLink ? ` (${words.opens})` : ""}`);
        if (index === 0) {
          const ring = draw("svg", { class: "dt-ring", viewBox: "0 0 60 60", "aria-hidden": "true" }, mark);
          draw("circle", { cx: 30, cy: 30, r: 26, pathLength: 1 }, ring);
        }
        const disc = make("span", "dt-disc", mark);
        if (several) disc.textContent = number;
        else if (isLink) icon("out", disc);
        // A single marker says everything itself, unless it has words of its own.
        if (!several && !spot.label) return;
        const row = build("dt-direction", list);
        const badge = make("span", "dt-disc", row);
        if (several) badge.textContent = number;
        else icon(isLink ? "out" : "next", badge);
        make("span", "", row, name).dir = dirOf(name);
      });
    }

    function render(moving: boolean) {
      const stop = show.stops[at];
      root.dataset.look = show.look;
      root.dataset.ground = show.ground;
      root.dataset.frame = show.frame;
      root.dir = show.right ? "rtl" : "ltr";
      root.lang = show.lang;
      const paper = { light: "#eef3fc", sign: show.sign, dark: "#0a1430" }[show.ground] ?? "#eef3fc";
      // On a ground in the colour of the signs, the signs change places with their letters.
      const [plate, letters] = show.ground === "sign" ? [stage.ink(show.sign), show.sign] : [show.sign, stage.ink(show.sign)];
      const colours: Record<string, string> = { accent: show.accent, "on-accent": stage.ink(show.accent), sign: plate, "on-sign": letters, paper, ink: stage.ink(paper), rail: show.ground === "light" ? show.sign : stage.ink(paper) };
      for (const [name, colour] of Object.entries(colours)) root.style.setProperty(`--dt-${name}`, colour);

      if (picture.src !== stop.src) {
        if (moving && picture.src) {
          old.src = picture.src;
          old.style.cssText = picture.style.cssText;
          old.style.opacity = "1";
          leaving = shown && layout ? { w: shown.w, h: shown.h, left: layout.left, top: layout.top } : null;
          old.hidden = !leaving;
        }
        picture.src = stop.src;
      }
      picture.alt = fill(words.picture, { title: stopName(at) });
      if (moving) body.scrollTop = 0;
      heading.textContent = stop.title;
      heading.hidden = !stop.title;
      note.textContent = stop.note;
      note.hidden = !stop.note;
      // A sign reads the way its words do, whatever language the buttons speak.
      body.dir = dirOf(stage.wordsOf(stop));
      const held = [marks, list].map((box) => [...box.children].indexOf(doc.activeElement as Element)).find((index) => index >= 0) ?? -1;
      directions(stop);
      list.hidden = !list.children.length;
      sign.toggleAttribute("data-empty", options.sign === false || (!stop.title && !stop.note && !list.children.length));
      goal.hidden = !ended;
      root.toggleAttribute("data-ended", ended);

      const { route: way, place } = state();
      if (lineBox) {
        lineBox.hidden = !show.line;
        lineBox.setAttribute("aria-label", words.route);
        const track = make("ol", "dt-track");
        track.style.setProperty("--dt-all", String(way.length));
        track.style.setProperty("--dt-at", String(place));
        crowd(track, way.length);
        way.forEach((index, step) => {
          const station = make("button", "dt-station", make("li", step < place ? "dt-been" : "", track));
          station.type = "button";
          station.setAttribute("aria-label", stopName(index));
          station.title = stopName(index);
          if (step === place) station.setAttribute("aria-current", "step");
          make("i", "", station);
          make("span", "", station, stopName(index)).setAttribute("aria-hidden", "true");
          station.addEventListener("click", () => jump(step), listen);
        });
        make("b", "dt-here", track).setAttribute("aria-hidden", "true");
        const before = lineBox.firstElementChild as HTMLElement | null;
        const hadFocus = before?.contains(doc.activeElement);
        // The yellow disc slides: it starts where the last one stood.
        const last = before?.style.getPropertyValue("--dt-at");
        if (last && moving) track.style.setProperty("--dt-at", String(Math.min(Number(last), way.length - 1)));
        lineBox.replaceChildren(track);
        if (hadFocus) (track.children[place].firstElementChild as HTMLElement).focus({ preventScroll: true });
        if (last && moving) {
          track.getBoundingClientRect();
          track.style.setProperty("--dt-at", String(place));
        }
      }
      if (count) count.textContent = fill(words.count, { at: new Intl.NumberFormat(show.lang).format(place + 1), all: new Intl.NumberFormat(show.lang).format(way.length) });
      if (backButton) backButton.disabled = route.length < 2 && !ended;
      if (nextButton) {
        const isLast = ended || ways.lead(show.stops, at) < 0;
        nextButton.lastElementChild!.textContent = isLast ? words.again : words.next;
        nextButton.toggleAttribute("data-again", isLast);
        nextButton.querySelector("path")?.setAttribute("d", icons[isLast ? "again" : "next"]);
      }
      drawPlay();
      if (moving) run();
      else settle();
      // Whoever follows with the keyboard stays on the marker, or starts at the first one of the next stop.
      if (held >= 0) ((marks.children[moving ? 0 : held] ?? marks.firstElementChild) as HTMLElement | null)?.focus({ preventScroll: true });
      for (const index of ways.ahead(show.stops, at).slice(1, 3)) new win.Image().src = show.stops[index].src;
      options.onChange?.(state());
    }
    function drawPlay() {
      if (!playButton) return;
      playButton.lastElementChild!.textContent = playing ? words.pause : words.play;
      playButton.toggleAttribute("data-on", playing);
      playButton.querySelector("path")?.setAttribute("d", icons[playing ? "pause" : "play"]);
    }

    function go(to: number, fresh = false) {
      if (!show.stops[to]) return;
      win.clearTimeout(timer);
      const known = route.lastIndexOf(to);
      // Back at the start, or at a stop on the way here: the route ends there again.
      route = fresh || to === 0 ? [to] : known >= 0 ? route.slice(0, known + 1) : [...route, to];
      at = to;
      ended = false;
      render(true);
    }
    /** To a station of the line, with all the stations before it. */
    function jump(step: number) {
      const way = state().route;
      if (way[step] === undefined || (step === route.length - 1 && !ended)) return;
      win.clearTimeout(timer);
      route = way.slice(0, step + 1);
      at = route[step];
      ended = false;
      render(true);
    }
    function finish() {
      win.clearTimeout(timer);
      ended = true;
      playing = false;
      render(false);
      (goal.querySelector("button") as HTMLElement).focus({ preventScroll: true });
    }
    function next() {
      const to = ended ? -1 : ways.lead(show.stops, at);
      if (to < 0) go(0, true);
      else go(to);
    }
    function back() {
      if (ended) {
        ended = false;
        render(false);
      } else if (route.length > 1) jump(route.length - 2);
    }
    function play(on: boolean) {
      if (on && (ended || ways.lead(show.stops, at) < 0)) go(0, true);
      playing = on;
      drawPlay();
      wait();
      options.onChange?.(state());
    }

    const steer = (event: KeyboardEvent) => {
      const from = event.target as HTMLElement | null;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || from?.closest?.("input,textarea,select,[contenteditable]")) return;
      // A dialog has the keys to itself, unless the tour is what it shows.
      const dialog = from?.closest?.("dialog,[role=dialog]");
      if (dialog && !dialog.contains(root)) return;
      const forward = show.right ? "ArrowLeft" : "ArrowRight";
      const backward = show.right ? "ArrowRight" : "ArrowLeft";
      // Page down and page up are what a clicker for slides sends.
      if (event.key === forward || event.key === "PageDown") next();
      else if (event.key === backward || event.key === "PageUp") back();
      else if (event.key === "Home") go(0, true);
      else return;
      event.preventDefault();
    };
    (options.keys ? doc : root).addEventListener("keydown", steer as EventListener, listen);
    doc.addEventListener("visibilitychange", () => (doc.hidden ? win.clearTimeout(timer) : frame || wait()), listen);

    let started = false;
    // Nothing shows before it has its place.
    scene.style.visibility = "hidden";
    const size = new win.ResizeObserver(() => {
      const [w, h] = [scene.clientWidth, scene.clientHeight];
      if (!w || !h || (w === width && h === height)) return;
      width = w;
      height = h;
      crowd(lineBox?.firstElementChild, state().route.length);
      if (started) settle();
      else {
        // The first look: the pointer comes in and leads to the first marker.
        started = true;
        scene.style.visibility = "";
        if (options.still) settle();
        else run();
      }
    });
    size.observe(scene);
    render(false);

    return {
      go,
      next,
      back,
      play,
      state,
      update(changed, to = at) {
        show = changed;
        at = stage.clamp(to, 0, show.stops.length - 1);
        route = route.filter((index) => index < show.stops.length);
        if (route[route.length - 1] !== at) route = [at];
        render(false);
      },
      locate(x, y, anywhere = false) {
        if (!layout || !view) return null;
        const box = glass.getBoundingClientRect();
        const stop = show.stops[at];
        const place = { x: ((x - box.left - view.x) / (stop.w * view.scale)) * 100, y: ((y - box.top - view.y) / (stop.h * view.scale)) * 100 };
        return !anywhere && (x < box.left || x > box.right || y < box.top || y > box.bottom) ? null : place;
      },
      destroy() {
        off.abort();
        size.disconnect();
        end();
        win.clearTimeout(timer);
        root.replaceChildren();
        root.classList.remove("dt");
      },
    };
  };
}
