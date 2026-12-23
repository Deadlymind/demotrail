"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { knownSize, readPicture, readScreens, sizeOf, titleOf } from "@/engine/pictures";
import { openRoad, repair } from "@/engine/repair";
import { isLong } from "@/engine/stage";
import { addCover, addScreens, addSpot, type Cover, type CoverKind, coverAt, coverEverywhere, cut, duplicateScreen, freePlace, fresh, limits, moveScreen, newId, type Part, readProject, removeCover, removeScreen, removeSpot, type Screen, setCover, setScreen, setSpot, type Spot, type Trail, TrailError, validate } from "@/engine/trail";
import { type Fault, goal } from "@/engine/ways";
import { readOwn } from "@/home/tour";
import { t } from "@/i18n";
import { fromClassic, toast, useClassicWork, useDraft, useHistory } from "@/kit";
import { clinicTrail } from "@/samples/clinic";
import { thirstyTrail } from "@/samples/thirsty";
import { explain, leftOut } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { classicTour, discard, drawCard, forgetTours, isKeeping, keepingKey, note, setKeeping, takeIncoming, toGoOn, tourKey, tourVersion } from "./store";

export type Mode = "markers" | "cover" | "map";
export type SampleName = "signs" | "clinic";
const samples: Record<SampleName, () => Trail> = { signs: thirstyTrail, clinic: clinicTrail };
type Place = { at: number; pin: number; cover: number };

const blank = (): Trail => ({ ...fresh, title: "", screens: [] });
/** Pictures are measured before a tour appears: its frame depends on them, and nothing below the first one has to move. */
const measure = (screens: readonly Screen[]) => Promise.all(screens.map(({ src }) => sizeOf(src).catch(() => undefined)));

/** Tall pictures come from a phone. */
function frameFor(screens: readonly Screen[]): Trail["frame"] {
  const tall = screens.filter((screen) => {
    const size = knownSize(screen.src);
    return size && size.h / size.w > 1.5 && size.h / size.w < 2.6;
  });
  return tall.length > screens.length / 2 ? "Phone" : "Browser";
}

/** Everything the editor knows and can do. The components only draw it. */
export function useTour() {
  const lang = useLocale();
  const history = useHistory<Trail>(blank);
  const { value: trail, set, reset } = history;
  const [id, setId] = useState("");
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Place>({ at: 0, pin: -1, cover: -1 });
  const [mode, setMode] = useState<Mode>("markers");
  const [busy, setBusy] = useState("");
  const [keeping, setKeep] = useState(true);
  /** The list of tours cannot be written, so nobody would find this one again. */
  const [unlisted, setUnlisted] = useState(false);
  /** A tour that is not kept is about to make room. The answer says whether it may. */
  const [leaving, setLeaving] = useState<((goes: boolean) => void) | null>(null);
  /** The sample as it was opened. As long as nothing was changed it is not worth keeping. */
  const sample = useRef<{ name: SampleName; trail: Trail; lang: string } | null>(null);
  const untouched = sample.current?.trail === trail;
  /** The tour as it is right now, also for work that began a while ago, such as reading screenshots. */
  const latest = useRef(trail);
  useLayoutEffect(() => {
    latest.current = trail;
  }, [trail]);

  // Every tour has an entry of its own on this device, so no tab writes over the tour of another.
  const own = open && keeping && !untouched && trail.screens.length > 0;
  const loading = useRef<{ id: string; found: unknown; done: (found: unknown) => void } | null>(null);
  const kept = useDraft<Trail>(
    tourKey(id),
    own ? trail : null,
    (saved) => {
      if (loading.current) {
        loading.current.found = saved;
        return;
      }
      // The visitor chose the version of the other tab.
      try {
        const next = validate(saved);
        sample.current = null;
        latest.current = next;
        reset(next);
        setPlace((now) => ({ at: now.at, pin: -1, cover: -1 }));
      } catch (problem) {
        toast.error(explain(problem));
      }
    },
    tourVersion,
  );
  const draft = { ...kept, refused: kept.refused || unlisted };
  const status = useRef(draft);
  useLayoutEffect(() => {
    status.current = draft;
  });
  useEffect(() => {
    const asked = loading.current;
    if (!kept.ready || asked?.id !== id) return;
    loading.current = null;
    asked.done(asked.found);
  }, [kept.ready, id]);
  /** Opens the entry of a tour and reads what is in it. */
  const load = (next: string) =>
    new Promise<unknown>((done) => {
      loading.current = { id: next, found: null, done };
      setOpen(false);
      setId(next);
    });

  // On the list as soon as there is something to keep, and before the page can close.
  const { title } = trail;
  const stops = trail.screens.length;
  const { savedAt } = kept;
  useEffect(() => {
    if (own) setUnlisted(!note({ id, title, stops, at: savedAt ?? Date.now() }));
  }, [own, id, title, stops, savedAt]);
  const first: Screen | undefined = trail.screens[0];
  // biome-ignore lint/correctness/useExhaustiveDependencies: only what is seen of the first stop makes a new picture
  useEffect(() => {
    if (!own || !first) return;
    const timer = setTimeout(() => void drawCard(id, first).catch(() => undefined), 600);
    return () => clearTimeout(timer);
  }, [own, id, first?.src, first?.covers]);

  const at = Math.max(0, Math.min(place.at, trail.screens.length - 1));
  const screen: Screen | undefined = trail.screens[at];
  const pin = screen && place.pin < screen.spots.length ? place.pin : -1;
  const cover = screen && place.cover < screen.covers.length ? place.cover : -1;

  const show = useCallback(
    (next: Trail, name: SampleName | null, where: Partial<Place> = {}, as = newId()) => {
      sample.current = name ? { name, trail: next, lang } : null;
      latest.current = next;
      setId(as);
      reset(next);
      setPlace({ at: 0, pin: -1, cover: -1, ...where });
      setMode("markers");
      setOpen(true);
    },
    [reset, lang],
  );

  const present = async (next: Trail, ...how: [SampleName | null, Partial<Place>?, string?]) => {
    await measure(next.screens.slice(0, 1));
    show(next, ...how);
  };

  const [begun, setBegun] = useState(false);
  /** The tour of the classic design, when it has opened by itself. Until a copy is stored here it stays news. */
  const theirs = useRef<{ trail: Trail; taken: () => void } | null>(null);
  useEffect(() => {
    if (!savedAt) return;
    theirs.current?.taken();
    theirs.current = null;
  }, [savedAt]);

  // The first tour: whatever brought the visitor here, then the one that was open last, then that of the classic design, then the sample.
  // biome-ignore lint/correctness/useExhaustiveDependencies: happens once
  useEffect(() => {
    const begin = async () => {
      setKeep(isKeeping());
      // The address is tidied at once. Others take their own words out of it, and later this would put them back.
      const address = new URL(location.href);
      const asked = ["new", "sample"].find((name) => address.searchParams.has(name));
      for (const name of ["new", "sample"]) address.searchParams.delete(name);
      if (asked) window.history.replaceState(window.history.state, "", address);
      const marker = readOwn();
      const incoming = await takeIncoming();
      if (incoming.length) {
        await measure(incoming);
        return show({ ...blank(), title: t("My tour"), frame: frameFor(incoming), screens: incoming }, null);
      }
      if (marker) {
        const tour = thirstyTrail();
        const last = tour.screens.length - 1;
        return present(setScreen(tour, last, { title: marker.text || t("Your sign"), note: "", spots: [{ x: marker.x, y: marker.y, label: "", target: "" }] }), null, { at: last, pin: 0 });
      }
      if (asked === "new") return show(blank(), null);
      if (asked) return present(samples.signs(), "signs");
      for (const one of toGoOn()) {
        const found = await load(one);
        try {
          if (found) return await present(validate(found), null, {}, one);
        } catch (problem) {
          toast.error(explain(problem));
        }
      }
      const classic = await classicTour().catch(() => null);
      const { news, taken } = fromClassic("tour", classic ? [classic] : [], String);
      // Where nothing is kept, it opens on every visit.
      if (!classic || (isKeeping() && !news.length)) return present(samples.signs(), "signs");
      theirs.current = { trail: readProject(classic), taken };
      return present(theirs.current.trail, null);
    };
    void begin()
      .catch(() => show(samples.signs(), "signs"))
      .then(() => setBegun(true));
  }, []);

  // An untouched sample speaks the language of the page.
  useEffect(() => {
    if (sample.current && sample.current.trail === trail && sample.current.lang !== lang) {
      const { name } = sample.current;
      const next = samples[name]();
      sample.current = { name, trail: next, lang };
      reset(next);
    }
  }, [lang, trail, reset]);

  // Undo and redo go to where something changes, otherwise it would happen unseen.
  const before = useRef(trail);
  const jumping = useRef(false);
  useEffect(() => {
    const old = before.current;
    before.current = trail;
    if (!jumping.current) return;
    jumping.current = false;
    const index = trail.screens.findIndex((one, position) => one !== old.screens[position]);
    if (index >= 0) setPlace((now) => (now.at === index ? now : { at: index, pin: -1, cover: -1 }));
  }, [trail]);
  const undo = () => {
    jumping.current = true;
    history.undo();
  };
  const redo = () => {
    jumping.current = true;
    history.redo();
  };

  // A tour whose stops were all deleted does not come back on the next visit. Until then there is undo.
  const isEmptied = open && history.canUndo && !trail.screens.length;
  const { forget } = kept;
  useEffect(() => {
    if (isEmptied) void Promise.all([discard(id), forget()]).catch(() => undefined);
  }, [isEmptied, id, forget]);

  // Without a saved copy, closing the tab loses the work.
  useEffect(() => {
    if ((keeping && !draft.refused) || untouched || trail === theirs.current?.trail || !trail.screens.length) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [keeping, draft.refused, untouched, trail]);

  // Whoever stops the keeping in one tab stops it in all of them.
  useEffect(() => {
    const hear = (event: StorageEvent) => {
      if (event.key === keepingKey) setKeep(isKeeping());
    };
    window.addEventListener("storage", hear);
    return () => window.removeEventListener("storage", hear);
  }, []);

  // The same tour in two tabs is allowed, but nobody should do it without knowing.
  // biome-ignore lint/correctness/useExhaustiveDependencies: asks once for every tour that opens
  useEffect(() => {
    if (!own || typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("demotrail");
    channel.onmessage = ({ data }: MessageEvent<{ id: string; asks: boolean }>) => {
      if (data.id !== id) return;
      if (data.asks) channel.postMessage({ id, asks: false });
      else {
        toast(t("This tour is open in another tab too. If you change it in both, both versions are kept."), {
          id: "twice",
          duration: 15_000,
          action: { label: t("Work on a copy"), onClick: () => show({ ...latest.current, title: cut(t("{title} copy", { title: latest.current.title || t("My tour") }), limits.title) }, null) },
        });
      }
    };
    channel.postMessage({ id, asks: true });
    return () => {
      channel.close();
      toast.dismiss("twice");
      // An offer of the kit that belongs to this tour must not put its other version into the next one.
      toast.dismiss(`other-${tourKey(id)}`);
    };
  }, [own, id]);

  /** Runs a change and says what is wrong when it is refused. */
  const change = (make: (now: Trail) => Trail, label?: string): boolean => {
    try {
      const next = make(latest.current);
      latest.current = next;
      set(next, label);
      return true;
    } catch (problem) {
      toast.error(explain(problem));
      return false;
    }
  };
  const during = async (words: string, work: () => Promise<void>) => {
    setBusy(words);
    try {
      await work();
    } catch (problem) {
      toast.error(explain(problem));
    } finally {
      setBusy("");
    }
  };
  /** Waits until the last change is stored, and says whether that worked. */
  const isStored = async (): Promise<boolean> => {
    for (let round = 0; round < 100; round += 1) {
      const { ready, refused, pending, savedAt: stored } = status.current;
      if (refused) return false;
      if (ready && stored && !pending) return true;
      await new Promise((done) => setTimeout(done, 60));
    }
    return false;
  };
  /** Before another tour takes the place of this one: true when nothing gets lost, or when the visitor does not mind. */
  const mayGo = async (): Promise<boolean> => {
    if (sample.current?.trail === latest.current || !latest.current.screens.length) return true;
    if (keeping && (await isStored())) return true;
    // Unchanged, it is safe in the classic design.
    if (theirs.current?.trail === latest.current) return true;
    return new Promise((done) => {
      setLeaving(() => (goes: boolean) => {
        setLeaving(null);
        done(goes);
      });
    });
  };

  // With something else open here, a message offers the tour of the classic design when it has changed there.
  // The one that is open stays on the list.
  useClassicWork("tour", {
    ready: begun,
    empty: false,
    read: async () => (theirs.current ? null : classicTour()),
    open: (text) =>
      void during(t("Opening the tour"), async () => {
        if (await mayGo()) await present(readProject(text), null);
      }),
  });

  const select = (next: number, more: Partial<Place> = {}) => setPlace({ at: next, pin: -1, cover: -1, ...more });
  const putSpot = (spot: Partial<Spot> & { x: number; y: number }) => {
    if (screen && change((now) => addSpot(now, at, { label: "", target: "", ...spot }))) select(at, { pin: screen.spots.length });
  };
  const putCover = (one: Cover) => {
    if (screen && change((now) => addCover(now, at, one))) select(at, { cover: screen.covers.length });
  };
  /** The stages tell which part of a long page is being looked at. Every other picture is seen as a whole. */
  const seen = useRef<Part & { at: number }>({ at: -1, y: 50, high: 100 });
  const size = () => (screen && knownSize(screen.src)) ?? { w: 16, h: 10 };
  const inView = (): Part => (isLong(size()) && seen.current.at === at ? seen.current : { y: 50, high: 100 });

  const actions = {
    select,
    setMode,
    undo,
    redo,
    change,
    look: (part: Partial<Trail>, label?: string) => change((now) => ({ ...now, ...part }), label),
    editScreen: (part: Partial<Screen>, label?: string) => change((now) => setScreen(now, at, part), label && `${label} ${screen?.id}`),

    addSpot: putSpot,
    /** Without a place for it: where there is room, to be moved from there. */
    newSpot() {
      if (screen) putSpot(freePlace(screen.spots, inView()));
    },
    editSpot: (index: number, part: Partial<Spot>, label?: string) => change((now) => setSpot(now, at, index, part), label && `${label} ${screen?.id} ${index}`),
    /** The first marker shows the main way, so this one goes to the front. */
    lead(index: number) {
      if (!screen?.spots[index]) return;
      change((now) => setScreen(now, at, { spots: [now.screens[at].spots[index], ...now.screens[at].spots.filter((_, one) => one !== index)] }));
      select(at, { pin: 0 });
    },
    removeSpot(index: number) {
      change((now) => removeSpot(now, at, index));
      select(at);
    },
    addCover: putCover,
    newCover(kind: CoverKind) {
      setMode("cover");
      if (screen) putCover(coverAt(50, inView().y, size(), kind, screen.covers));
    },
    editCover: (index: number, part: Partial<Cover>, label?: string) => change((now) => setCover(now, at, index, part), label && `${label} ${screen?.id} ${index}`),
    removeCover(index: number) {
      change((now) => removeCover(now, at, index));
      select(at);
    },
    coverAll(index: number) {
      const one = screen?.covers[index];
      if (!one) return;
      change((now) => coverEverywhere(now, one));
      toast.success(t("The cover is on every stop now."));
    },

    /** From the map: a marker on one stop that leads to another. It can be moved to its place later. */
    connect(from: number, to: number) {
      const [start, end] = [trail.screens[from], trail.screens[to]];
      if (!start || !end) return;
      const known = start.spots.findIndex((spot) => goal(trail.screens, from, spot.target) === to);
      if (known >= 0) select(from, { pin: known });
      else if (change((now) => openRoad(now, from, { label: "", target: end.id }))) select(from, { pin: latest.current.screens[from].spots.length - 1 });
    },
    /** One click on the map puts right what is wrong there. */
    repair(fault: Fault) {
      if (!change((now) => repair(now, fault, t("Finish")))) return;
      const from = fault.kind === "lost" ? fault.from : fault.at;
      select(from, { pin: fault.kind === "self" ? fault.pin : latest.current.screens[from].spots.length - 1 });
    },

    duplicate() {
      if (!screen) return;
      if (change((now) => duplicateScreen(now, at, screen.title ? t("{title} copy", { title: screen.title }) : ""))) select(at + 1);
    },
    remove(index = at) {
      const one = trail.screens[index];
      if (!one || !change((now) => removeScreen(now, one.id))) return;
      select(Math.max(0, Math.min(index, trail.screens.length - 2)));
      // The message goes with the next change, so its button always means this one.
      toast(t("Deleted “{title}”.", { title: one.title || t("Stop {number}", { number: index + 1 }) }), { id: "deleted", action: { label: t("Undo"), onClick: undo } });
    },
    move(from: number, to: number) {
      if (to < 0 || to >= trail.screens.length) return;
      change((now) => moveScreen(now, from, to));
      select(to);
    },

    /** Screenshots go to the end of the tour. The first ones take the place of the sample. */
    addPictures: (files: readonly File[]) =>
      during(t("Reading the screenshots"), async () => {
        if (files.length > limits.screens) throw new TrailError("Add up to 50 screens per tour.");
        const added = await readScreens(files, leftOut);
        const isSample = sample.current?.trail === latest.current;
        const now = isSample ? blank() : latest.current;
        if (!now.screens.length) show(addScreens({ ...now, title: now.title || t("My tour"), frame: frameFor(added) }, added), null);
        else if (change((before) => addScreens(before, added))) select(now.screens.length);
      }),
    replacePicture: (file: File) =>
      during(t("Reading the screenshots"), async () => {
        const src = await readPicture(file);
        change((now) => {
          // While it was read, the stop may have moved, or gone.
          const index = now.screens.findIndex((one) => one.id === screen?.id);
          return index < 0 ? now : setScreen(now, index, { src, title: now.screens[index].title || cut(titleOf(file.name), limits.title) });
        });
      }),

    async start(name: SampleName | "blank") {
      if (!(await mayGo())) return;
      if (name === "blank") show(blank(), null);
      else await present(samples[name](), name);
    },
    openProject: (file: File) =>
      during(t("Opening the project"), async () => {
        if (file.size > limits.project) throw new TrailError("Choose a project file under 90 MB.");
        const next = readProject(await file.text());
        if (!(await mayGo())) return;
        await present(next, null);
        toast.success(t("Opened “{title}”.", { title: next.title || file.name }));
      }),
    openKept: (other: string) =>
      during(t("Opening the tour"), async () => {
        if (!(await mayGo())) return;
        const found = await load(other);
        try {
          if (!found) throw new TrailError("This tour is not on the device any more.");
          await present(validate(found), null, {}, other);
        } catch (problem) {
          // Nothing was replaced yet: back to the entry of the tour that was open.
          await load(id);
          setOpen(true);
          if (!found && !status.current.refused) await discard(other);
          throw problem;
        }
      }),
    /** Takes a tour off this device for good. */
    async throwAway(other: string) {
      await discard(other).catch(() => toast.error(t("The browser did not allow it. Clear the site data in its settings instead.")));
    },

    /** Switches saving on this device on or off. Off also deletes what this design has saved. */
    async keepTours(on: boolean) {
      setKeep(on);
      try {
        setKeeping(on);
        if (on) return;
        await forget();
        await forgetTours();
      } catch {
        toast.error(t("The browser did not allow it. Clear the site data in its settings instead."));
      }
    },
  };

  return { id, trail, at, screen, pin, cover, mode, open, busy, untouched, keeping, leaving, draft, canUndo: history.canUndo, canRedo: history.canRedo, seen, ...actions };
}
export type Tour = ReturnType<typeof useTour>;
