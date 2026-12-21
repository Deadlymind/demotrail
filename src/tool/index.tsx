"use client";
/* eslint-disable @next/next/no-img-element -- Local screenshots and embedded SVGs should never use an image server. */
import { useRef, useState, type CSSProperties } from "react";
import {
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
  demo,
  generate,
  removeScreen,
  validate,
  type Trail,
  type Screen,
  type Spot,
} from "./trail";
import { download } from "./files";
import "./tool.css";

async function screenshot(file: File): Promise<Screen> {
  if (
    !/^image\/(png|jpeg|webp)$/.test(file.type) ||
    file.size > 16 * 1024 * 1024
  )
    throw Error("Choose PNG, JPG or WebP screenshots up to 16 MB each.");
  const img = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(img.height, img.width)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Could not open that image.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      title: file.name.replace(/\.[^.]+$/, ""),
      note: "",
      id: crypto.randomUUID(),
      src: canvas.toDataURL("image/webp", 0.94),
      spots: [],
    };
  } finally {
    img.close();
  }
}
export default function DemoTrail() {
  const [trail, set] = useState(demo),
    [at, select] = useState(0),
    [pin, pick] = useState(0),
    [preview, show] = useState(""),
    [notice, tell] = useState(""),
    [busy, working] = useState(false),
    [sample, isSample] = useState(true);
  const upload = useRef<HTMLInputElement>(null),
    project = useRef<HTMLInputElement>(null),
    board = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const { screens } = trail,
    screen = screens[at],
    spot = screen?.spots[pin];
  const change = (v: Partial<Trail>) => set({ ...trail, ...v });
  const edit = (v: Partial<Screen>) =>
    change({ screens: screens.map((s, i) => (i === at ? { ...s, ...v } : s)) });
  const update = (v: Partial<Spot>) =>
    edit({
      spots: screen.spots.map((p, i) => (i === pin ? { ...p, ...v } : p)),
    });
  function goto(i: number) {
    select(i);
    pick(0);
    tell("");
  }
  function move(delta: number) {
    const arr = [...screens],
      to = at + delta;
    arr.splice(to, 0, ...arr.splice(at, 1));
    change({ screens: arr });
    goto(to);
  }
  function reset(t: Trail, example = false) {
    set(t);
    isSample(example);
    goto(0);
  }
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
  async function open(files: File[], saved = false) {
    if (!files.length || busy) return;
    working(true);
    tell("");
    try {
      if (saved) {
        if (files[0].size > 80 * 1024 * 1024)
          throw Error("Choose a project under 80 MB.");
        const data = validate(JSON.parse(await files[0].text()));
        if (!screens.length || sample || confirm("Replace the current tour?"))
          reset(data);
        return;
      }
      const old = sample ? [] : screens;
      if (old.length + files.length > 50)
        throw Error("Add up to 50 screens per tour.");
      const next = [...old];
      for (const f of files) next.push(await screenshot(f));
      if (next.reduce((n, s) => n + s.src.length, 0) > 75000000)
        throw Error("This tour is too large. Try smaller screenshots.");
      if (sample) reset({ ...trail, title: "My product tour", screens: next });
      else {
        change({ screens: next });
        goto(old.length);
      }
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
        void open(Array.from(e.dataTransfer.files));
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
      {busy && <p role="status">Preparing your screenshots…</p>}
      <div className="panel dt-grid">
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
                  {String(i + 1).padStart(2, "0")} · {s.title || "Untitled"}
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
                <button
                  type="button"
                  className="btn"
                  aria-label="Move screen earlier"
                  disabled={!at}
                  onClick={() => move(-1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Move screen later"
                  disabled={at === screens.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowRight />
                </button>
                <button
                  type="button"
                  className="btn"
                  aria-label="Delete screen"
                  onClick={() => {
                    if (confirm("Remove this screen and its hotspots?")) {
                      set(removeScreen(trail, screen.id));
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
                      alt={screen.title}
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
                        onPointerMove={(e) => {
                          if (
                            e.currentTarget.hasPointerCapture(e.pointerId) &&
                            pin === i
                          )
                            update(point(e.clientX, e.clientY));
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
                  value={screen.title}
                  onChange={(e) => edit({ title: e.target.value })}
                />
              </label>
              <label>
                Caption
                <textarea
                  className="field"
                  rows={2}
                  value={screen.note}
                  onChange={(e) => edit({ note: e.target.value })}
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
                      value={spot.label}
                      onChange={(e) => update({ label: e.target.value })}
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
                        <option key={s.id} value={s.id}>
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
                          type="range"
                          min="1"
                          max="99"
                          value={spot[k]}
                          onChange={(e) => update({ [k]: +e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      edit({ spots: screen.spots.filter((_, i) => i !== pin) });
                      pick(0);
                    }}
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
      <div className="panel row dt-bottom">
        <label>
          Tour title
          <input
            className="field"
            value={trail.title}
            onChange={(e) => change({ title: e.target.value })}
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
            onChange={(e) => change({ accent: e.target.value })}
          />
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
              confirm("Start a new tour? Unsaved edits will be lost.")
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
              confirm("Replace your tour with the example?")
            )
              reset(demo(), true);
          }}
        >
          Load sample
        </button>
      </div>
      <p className="muted">
        {sample ? "Adding your first images replaces this sample. " : ""}Drop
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
