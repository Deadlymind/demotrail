"use client";
/* eslint-disable @next/next/no-img-element -- Local screenshots and embedded SVGs should never use an image server. */
import { localized } from "../app/language";
import { useEffect, useCallback, useRef, useState, type CSSProperties } from "react";
import {
  Copy, ImagePlus, Undo2, Redo2,
  Download,
  FilePlus2,
  MousePointerClick,
  Play,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Upload,
  X,
  Plus,
  FolderOpen,
  Save,
} from "lucide-react";
import {
  demo, duplicate, checkSize,
  generate,
  removeScreen,
  validate,
  type Trail,
  type Screen,
  type Spot,
} from "./trail";
import { download } from "./files";
import { initial, record, travel, type Session } from "./history";
import { useDraft } from "./draft";
import "./tool.css";

function newId() {
  return crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
}
async function verifyImages(t: Trail) {
  for (const s of t.screens) {
    const img = new Image();
    img.src = s.src;
    try {
      await img.decode();
    } catch {
      throw Error("This project contains an unreadable screenshot.");
    }
  }
}

async function screenshot(file: File): Promise<Screen> {
  if (
    !/^image\/(png|jpeg|webp)$/.test(file.type) ||
    file.size > 16 * 1024 * 1024
  )
    throw Error("Choose PNG, JPG or WebP screenshots up to 16 MB each.");
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const scale = Math.min(1, 2400 / Math.max(img.height, img.width)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Could not open that image.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      title: file.name.replace(/\.[^.]+$/, "").slice(0, 200),
      note: "",
      id: newId(),
      src: canvas.toDataURL("image/webp", 0.94),
      spots: [],
    };
  } finally {
    URL.revokeObjectURL(img.src);
  }
}
export default function DemoTrail() {
  const [history, write] = useState(() => initial(demo(), true)),
    { trail, sample, at, pin } = history.current,
    [preview, show] = useState(""),
    [notice, tell] = useState(""),
    [loading, working] = useState(false);
  const restore = useCallback((t: Trail) => write(initial(t)), []);
  const draft = useDraft(trail, restore);
  const busy = loading || draft.waiting;
  const upload = useRef<HTMLInputElement>(null),
    replacement = useRef<HTMLInputElement>(null),
    project = useRef<HTMLInputElement>(null),
    board = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const { screens } = trail,
    screen = screens[at],
    spot = screen?.spots[pin];
  function change(v: Partial<Trail>, state?: Partial<Session>, group?: string) {
    write((h) => record(h, { ...h.current, ...state, trail: { ...h.current.trail, ...v } }, group));
    tell("");
  }
  const edit = (v: Partial<Screen>, group?: string) =>
    change({ screens: screens.map((s, i) => (i === at ? { ...s, ...v } : s)) }, undefined, group);
  const update = (v: Partial<Spot>, group?: string) =>
    edit({
      spots: screen.spots.map((p, i) => (i === pin ? { ...p, ...v } : p)),
    }, group);
  function goto(at: number, pin = 0) {
    write(h => ({ ...h, current: { ...h.current, at, pin }, group: undefined }));
    tell("");
  }
  function pick(i: number) { goto(at, i); }
  function move(delta: number) {
    const arr = [...screens],
      to = at + delta;
    arr.splice(to, 0, ...arr.splice(at, 1));
    change({ screens: arr }, { at: to });
  }
  function reset(t: Trail, example = false) {
    if (example || !t.screens.length) draft.pause();
    write(initial(t, example));
    tell("");
  }
  function undo(redo = false) {
    write(h => travel(h, redo));
    tell("");
  }
  function copyScreen() {
    try {
      change(duplicate(trail, at, newId()), { at: at + 1, sample: false });
    } catch (error) {
      tell(error instanceof Error ? error.message : "Unable to duplicate screen.");
    }
  }
  function removeSpot() {
    edit({ spots: screen.spots.filter((_, i) => i !== pin) });
    pick(0);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (busy || preview || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "s" && screen) {
        e.preventDefault();
        download("tour.json", JSON.stringify(trail), "application/json");
      }
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      if (key === "z" || key === "y") {
        e.preventDefault();
        undo(e.shiftKey || key === "y");
      }
    }
    function paste(e: ClipboardEvent) {
      const files = Array.from(e.clipboardData?.files ?? []).filter(file => file.type.startsWith("image/"));
      if (!files.length || preview || busy) return;
      e.preventDefault();
      void open(files);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
    };
  });
  function point(clientX: number, clientY: number) {
    const r = board.current!.getBoundingClientRect(),
      percent = (n: number) =>
        Math.max(1, Math.min(99, Math.round(n * 1000) / 10));
    return {
      x: percent((clientX - r.left) / r.width),
      y: percent((clientY - r.top) / r.height),
    };
  }
  function add(pos = { x: 50, y: 50 }) {
    if (screen.spots.length >= 30) {
      tell("Each screen can have up to 30 hotspots.");
      return;
    }
    edit({
      spots: [...screen.spots, { ...pos, label: "Continue", target: "" }],
    });
    pick(screen.spots.length);
  }
  async function open(files: File[], saved = false, replace = false) {
    if (!files.length || busy) return;
    working(true);
    tell("");
    try {
      if (saved) {
        if (files[0].size > 80 * 1024 * 1024)
          throw Error("Choose a project under 80 MB.");
        const data = validate(JSON.parse(await files[0].text()));
        await verifyImages(data);
        if (!screens.length || sample || confirm(localized("Replace the current tour?")))
          reset(data);
        return;
      }
      if (replace) {
        const { src } = await screenshot(files[0]);
        const next = screens.map((s, i) => i === at ? { ...s, src } : s);
        checkSize(next);
        change({ screens: next }, { sample: false });
        return;
      }
      const old = sample ? [] : screens;
      if (old.length + files.length > 50)
        throw Error("Add up to 50 screens per tour.");
      const next = [...old];
      for (const f of files) {
        next.push(await screenshot(f));
        checkSize(next);
      }
      change({ screens: next, title: sample && trail.title === "Roam · A weekend outdoors" ? "My product tour" : trail.title }, { sample: false, at: old.length, pin: 0 });
    } catch (err) {
      tell(err instanceof Error ? err.message : "Could not read those files.");
    } finally {
      working(false);
    }
  }
  return (
    <div
      className="demotrail stack"
      style={{ "--pin": trail.accent } as CSSProperties}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files);
        void open(files, files.length === 1 && /\.json$/i.test(files[0].name));
      }}
    >
      <div className="dt-top row">
        <div>
          <h1>Product tour studio</h1>
          <p className="muted">
            Connect screenshots into a clickable walkthrough.
          </p>
        </div>
        <input
          type="file"
          hidden
          accept="image/png,image/jpeg,image/webp"
          multiple
          ref={upload}
          onChange={(e) => {
            void open(Array.from(e.target.files || []));
            e.target.value = "";
          }}
        />
        <input
          type="file"
          hidden
          accept=".json"
          ref={project}
          onChange={(e) => {
            void open(Array.from(e.target.files || []), true);
            e.target.value = "";
          }}
        />
        <input type="file" hidden accept="image/png,image/jpeg,image/webp" ref={replacement}
          onChange={(e) => { void open(Array.from(e.target.files || []), false, true); e.target.value = ""; }} />
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => upload.current?.click()}
        >
          <Upload />
          Add screens
        </button>
        <button
          type="button"
          className="btn"
          disabled={!screen}
          onClick={() => {
            show(generate(trail));
            dialog.current?.showModal();
          }}
        >
          <Play />
          Preview
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={!screen}
          onClick={() => download("product-tour.html", generate(trail))}
        >
          <Download />
          Export HTML
        </button>
      </div>
      {notice && <p role="alert">{notice}</p>}
      {loading && <p role="status">Preparing your screenshots…</p>}
      <div className="panel dt-grid" inert={busy}>
        <section className="dt-left">
          <div className="row">
            <strong>Screens</strong>
            <span className="muted">{screens.length} / 50</span>
          </div>
          <div className="dt-list">
            {screens.map((s, i) => (
              <button
                type="button"
                key={s.id}
                aria-pressed={at === i}
                onClick={() => goto(i)}
              >
                <img src={s.src} alt="" />
                <span>
                  {String(i + 1).padStart(2, "0")} · {s.title ? <bdi translate="no">{s.title}</bdi> : "Untitled"}
                </span>
              </button>
            ))}
            <button
              type="button"
              className="btn"
              onClick={() => upload.current?.click()}
              disabled={busy}
            >
              <Plus /> {sample ? "Use my own" : "Add more"}
            </button>
          </div>
        </section>
        {screen ? (
          <>
            <div className="dt-center">
              <div className="row dt-bar">
                <b>Step {at + 1}</b>
                <button type="button" className="btn" title="Undo" aria-label="Undo" disabled={!history.past.length} onClick={() => undo()}><Undo2 /></button>
                <button type="button" className="btn" title="Redo" aria-label="Redo" disabled={!history.future.length} onClick={() => undo(true)}><Redo2 /></button>
                <button type="button" className="btn" title="Duplicate screen" aria-label="Duplicate screen" disabled={screens.length >= 50} onClick={copyScreen}><Copy /></button>
                <button type="button" className="btn" title="Replace screenshot" aria-label="Replace screenshot" onClick={() => replacement.current?.click()}><ImagePlus /></button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Move screen earlier" title="Move screen earlier"
                  disabled={!at}
                  onClick={() => move(-1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Move screen later" title="Move screen later"
                  disabled={at === screens.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowRight />
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Delete screen" title="Delete screen"
                  onClick={() => {
                    if (confirm(localized("Remove this screen and its hotspots?"))) {
                      change(removeScreen(trail, screen.id));
                      goto(Math.max(0, at - 1));
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <div className="dt-view">
                <div className={"dt-case dt-" + trail.frame}>
                  <div
                    ref={board}
                    className="dt-board"
                    onClick={(e) => {
                      if (e.target === e.currentTarget)
                        add(point(e.clientX, e.clientY));
                    }}
                  >
                    <img
                      src={screen.src}
                      translate="no" alt={screen.title}
                      draggable={false}
                    />
                    {screen.spots.map((p, i) => (
                      <button
                        type="button"
                        key={i}
                        aria-label={"Select hotspot " + (i + 1)}
                        className="dt-pin"
                        aria-pressed={pin === i}
                        style={{ left: p.x + "%", top: p.y + "%" }}
                        onClick={() => pick(i)}
                        onPointerDown={(e) => {
                          pick(i);
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Delete" || e.key === "Backspace") {
                            e.preventDefault();
                            if (pin === i) removeSpot();
                          }
                          const d = e.shiftKey ? 5 : 1;
                          const dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0;
                          const dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
                          if (!dx && !dy) return;
                          e.preventDefault();
                          const clamp = (n: number) => Math.min(99, Math.max(1, n));
                          edit({ spots: screen.spots.map((item, index) => index === i ? { ...p, x: clamp(p.x + dx), y: clamp(p.y + dy) } : item) });
                          pick(i);
                        }}
                        onPointerMove={(e) => {
                          if (
                            e.currentTarget.hasPointerCapture(e.pointerId) &&
                            pin === i
                          )
                            update(point(e.clientX, e.clientY), "drag");
                        }}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="dt-help">
                <MousePointerClick /> Click a screenshot to add a hotspot. Drag
                a dot to move it.
              </p>
            </div>
            <section className="stack dt-right">
              <label>
                Step title
                <input
                  className="field"
                  maxLength={200} value={screen.title}
                  onChange={(e) => edit({ title: e.target.value }, "step")}
                />
              </label>
              <label>
                Caption
                <textarea
                  className="field"
                  rows={2}
                  maxLength={2000} value={screen.note}
                  onChange={(e) => edit({ note: e.target.value }, "note")}
                />
              </label>
              <div className="row">
                <strong>Hotspots</strong>
                {screen.spots.map((_, i) => (
                  <button
                    type="button"
                    className="btn"
                    key={i}
                    aria-pressed={pin === i}
                    onClick={() => pick(i)}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn"
                  aria-label="Add centered hotspot"
                  onClick={() => add()}
                >
                  <Plus />
                </button>
              </div>
              {spot && (
                <>
                  <label>
                    Tooltip
                    <input
                      className="field"
                      maxLength={160} value={spot.label}
                      onChange={(e) => update({ label: e.target.value }, "label")}
                    />
                  </label>
                  <label>
                    On click
                    <select
                      className="field"
                      value={spot.target}
                      onChange={(e) => update({ target: e.target.value })}
                    >
                      <option value="">Next screen · wrap at end</option>
                      {screens.map((s, i) => (
                        <option translate="no" key={s.id} value={s.id}>
                          {i + 1}. {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="dt-split">
                    {(["x", "y"] as const).map((k) => (
                      <label key={k}>
                        {k.toUpperCase()} · {spot[k]}%
                        <input
                          type="range" step="0.1"
                          min="1"
                          max="99"
                          value={spot[k]}
                          onChange={(e) => update({ [k]: +e.target.value }, k)}
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={removeSpot}
                  >
                    <Trash2 />
                    Remove hotspot
                  </button>
                </>
              )}
            </section>
          </>
        ) : (
          <div className="dt-empty">
            {history.past.length > 0 && <button type="button" className="btn" onClick={() => undo()}><Undo2 />Undo</button>}
            <button
              type="button"
              className="btn primary"
              onClick={() => upload.current?.click()}
            >
              Choose screenshots
            </button>
          </div>
        )}
      </div>
      <div className="panel row dt-bottom" inert={busy}>
        <label>
          Tour title
          <input
            className="field"
            maxLength={200} value={trail.title}
            onChange={(e) => change({ title: e.target.value }, undefined, "title")}
          />
        </label>
        <label>
          Frame
          <select
            className="field"
            value={trail.frame}
            onChange={(e) =>
              change({ frame: e.target.value as Trail["frame"] })
            }
          >
            <option>Browser</option>
            <option>Phone</option>
            <option>None</option>
          </select>
        </label>
        <label>
          Dots
          <input
            type="color"
            value={trail.accent}
            onChange={(e) => change({ accent: e.target.value }, undefined, "accent")}
          />
        </label>
        <label>
          Autoplay delay
          <select className="field" value={trail.delay ?? 4} onChange={e => change({ delay: Number(e.target.value) })}>
            {Array.from({ length: 14 }, (_, i) => <option value={i + 2} key={i + 2}>{i + 2} seconds</option>)}
          </select>
        </label>
        <button
          type="button"
          className="btn"
          disabled={!screen}
          onClick={() =>
            download("tour.json", JSON.stringify(trail), "application/json")
          }
        >
          <Save />
          Save project
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => project.current?.click()}
        >
          <FolderOpen />
          Open
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (
              !screens.length ||
              confirm(localized("Start a new tour? Unsaved edits will be lost."))
            )
              reset({ ...demo(), title: "My product tour", screens: [] });
          }}
        >
          <FilePlus2 />
          New
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (
              !screens.length ||
              confirm(localized("Replace your tour with the example?"))
            )
              reset(demo(), true);
          }}
        >
          Load sample
        </button>
      </div>
      <div className="row dt-save">
        <label style={{display:"flex",alignItems:"center"}}>
          <input type="checkbox" checked={draft.enabled} disabled={busy || draft.disabled} onChange={draft.toggle} />
          Remember draft on this device
        </label>
        <span className="muted" role="status">{draft.status}</span>
        {draft.available && <button type="button" className="btn" disabled={busy || draft.disabled && !!screen} onClick={draft.resume}>Restore draft</button>}
        {draft.available && <button type="button" className="btn" disabled={busy} onClick={draft.clear}>Clear draft</button>}
      </div>
      <p className="muted">
        {sample ? "Adding your first images replaces this sample. " : ""}Paste or drop
        PNG, JPG or WebP files anywhere. Exports include every screenshot.
        Review sensitive information before sharing.
      </p>
      <dialog aria-label="Tour preview" ref={dialog} onClose={() => show("")}>
        <button
          type="button"
          className="btn"
          onClick={() => dialog.current?.close()}
        >
          <X />
          Close preview
        </button>
        {preview && (
          <iframe
            sandbox="allow-scripts"
            title="Tour preview"
            srcDoc={preview}
          />
        )}
      </dialog>
    </div>
  );
}
