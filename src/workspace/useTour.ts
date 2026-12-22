"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { knownSize, readPicture, readScreens, titleOf } from "@/engine/pictures";
import { isLong } from "@/engine/stage";
import { addCover, addScreens, addSpot, type Cover, type CoverKind, coverAt, coverEverywhere, duplicateScreen, freePlace, fresh, limits, moveScreen, newId, type Part, readProject, removeCover, removeScreen, removeSpot, type Screen, setCover, setScreen, setSpot, type Spot, type Trail, TrailError } from "@/engine/trail";
import { goal } from "@/engine/ways";
import { readOwn } from "@/home/tour";
import { t } from "@/i18n";
import { toast, useDraft, useHistory } from "@/kit";
import { clinicTrail } from "@/samples/clinic";
import { thirstyTrail } from "@/samples/thirsty";
import { explain, leftOut } from "@/ui/problems";
import { useLocale } from "@/use-locale";
import { discard, draftKey, forgetEverything, keep, takeDown, takeIncoming, takeLegacy } from "./store";

export type Mode = "markers" | "cover" | "map";
export type SampleName = "signs" | "clinic";
const samples: Record<SampleName, () => Trail> = { signs: thirstyTrail, clinic: clinicTrail };
type Place = { at: number; pin: number; cover: number };
type Saved = { id: string; trail: Trail };

const keepingKey = "demotrail.keep";
const blank = (): Trail => ({ ...fresh, title: "", screens: [] });
const setAddress = (address: URL) => window.history.replaceState(window.history.state, "", address);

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
  const [keeping, setKeeping] = useState(true);
  /** The sample as it was opened. As long as nothing was changed it is not worth keeping. */
  const sample = useRef<{ name: SampleName; trail: Trail; lang: string } | null>(null);
  const found = useRef<Saved | null>(null);
  const untouched = sample.current?.trail === trail;

  const own = open && keeping && !untouched && trail.screens.length > 0;
  const value = useMemo<Saved | null>(() => (own ? { id, trail } : null), [own, id, trail]);
  const draft = useDraft<Saved>(
    draftKey,
    value,
    (saved) => {
      found.current = saved;
    },
    2,
  );

  const at = Math.max(0, Math.min(place.at, trail.screens.length - 1));
  const screen: Screen | undefined = trail.screens[at];
  const pin = screen && place.pin < screen.spots.length ? place.pin : -1;
  const cover = screen && place.cover < screen.covers.length ? place.cover : -1;

  const show = useCallback(
    (next: Trail, name: SampleName | null, where: Partial<Place> = {}) => {
      sample.current = name ? { name, trail: next, lang } : null;
      setId(newId());
      reset(next);
      setPlace({ at: 0, pin: -1, cover: -1, ...where });
    },
    [reset, lang],
  );

  // The first tour: whatever brought the visitor here, then the last draft, then the sample.
  // biome-ignore lint/correctness/useExhaustiveDependencies: happens once, as soon as the draft has been looked for
  useEffect(() => {
    if (!draft.ready || open) return;
    const begin = async () => {
      setKeeping(localStorage.getItem(keepingKey) !== "no");
      const address = new URL(location.href);
      const marker = readOwn();
      const incoming = await takeIncoming();
      const saved = found.current ?? (await takeLegacy().catch(() => null));
      const wantsNew = address.searchParams.has("new");
      const wantsSample = address.searchParams.has("sample");
      if (saved && (marker || incoming.length || wantsNew || wantsSample)) await keep(saved.id, saved.trail).catch(() => undefined);
      if (incoming.length) show({ ...blank(), title: t("My tour"), frame: frameFor(incoming), screens: incoming }, null);
      else if (marker) {
        const tour = thirstyTrail();
        const last = tour.screens.length - 1;
        show(setScreen(tour, last, { title: marker.text || t("Your sign"), note: "", spots: [{ x: marker.x, y: marker.y, label: "", target: "" }] }), null, { at: last, pin: 0 });
      } else if (wantsNew) show(blank(), null);
      else if (saved && !wantsSample) {
        show(saved.trail, null);
        setId(saved.id);
      } else show(samples.signs(), "signs");
      for (const name of ["new", "sample"]) address.searchParams.delete(name);
      setAddress(address);
      setOpen(true);
    };
    void begin().catch(() => {
      show(samples.signs(), "signs");
      setOpen(true);
    });
  }, [draft.ready]);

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

  // Without a saved copy, closing the tab loses the work.
  useEffect(() => {
    if ((keeping && !draft.refused) || untouched || !trail.screens.length) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [keeping, draft.refused, untouched, trail]);

  /** Runs a change and says what is wrong when it is refused. */
  const change = (make: (now: Trail) => Trail, label?: string): boolean => {
    try {
      set(make(trail), label);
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
  /** Puts the open tour on the shelf before another one takes its place. */
  const putAway = async () => {
    if (own) await keep(id, trail);
  };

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

    /** From the map: a marker on one stop that leads to another. */
    connect(from: number, to: number) {
      const [start, end] = [trail.screens[from], trail.screens[to]];
      if (!start || !end) return;
      const known = start.spots.findIndex((spot) => goal(trail.screens, from, spot.target) === to);
      if (known >= 0) {
        select(from, { pin: known });
        return;
      }
      // It can be moved to its place later.
      if (change((now) => addSpot(now, from, { ...freePlace(start.spots), label: "", target: end.id }))) select(from, { pin: start.spots.length });
    },

    duplicate() {
      if (!screen) return;
      if (change((now) => duplicateScreen(now, at, screen.title ? t("{title} copy", { title: screen.title }) : ""))) select(at + 1);
    },
    remove(index = at) {
      const one = trail.screens[index];
      if (!one) return;
      change((now) => removeScreen(now, one.id));
      select(Math.max(0, Math.min(index, trail.screens.length - 2)));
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
        if (untouched || !trail.screens.length) {
          show(addScreens({ ...(untouched ? blank() : trail), title: untouched || !trail.title ? t("My tour") : trail.title, frame: frameFor(added) }, added), null);
          return;
        }
        if (change((now) => addScreens(now, added))) select(trail.screens.length);
      }),
    replacePicture: (file: File) =>
      during(t("Reading the screenshots"), async () => {
        const src = await readPicture(file);
        change((now) => setScreen(now, at, { src, ...(screen?.title ? {} : { title: titleOf(file.name) }) }));
      }),

    start: (name: SampleName | "blank") =>
      during("", async () => {
        await putAway();
        if (name === "blank") show(blank(), null);
        else show(samples[name](), name);
      }),
    openProject: (file: File) =>
      during(t("Opening the project"), async () => {
        if (file.size > limits.project) throw new TrailError("Choose a project file under 90 MB.");
        const next = readProject(await file.text());
        await putAway();
        show(next, null);
        toast.success(t("Opened “{title}”.", { title: next.title || file.name }));
      }),
    openKept: (kept: string) =>
      during(t("Opening the project"), async () => {
        const next = await takeDown(kept);
        if (!next) throw new TrailError("This tour is not on the device any more.");
        await putAway();
        await discard(kept);
        show(next, null);
        setId(kept);
      }),

    /** Switches saving on this device on or off. Off also deletes what was saved. */
    async keepTours(on: boolean) {
      setKeeping(on);
      if (on) localStorage.removeItem(keepingKey);
      else {
        localStorage.setItem(keepingKey, "no");
        await draft.forget();
        await forgetEverything();
      }
    },
  };

  return { trail, at, screen, pin, cover, mode, open, busy, untouched, keeping, draft, canUndo: history.canUndo, canRedo: history.canRedo, seen, ...actions };
}
export type Tour = ReturnType<typeof useTour>;
