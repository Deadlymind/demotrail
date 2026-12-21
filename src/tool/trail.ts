import { locale, rtl, t as translate } from "../i18n";
import { html, payload } from "./files";
import { sampleImage } from "./sample";

// Only our own defaults carry this symbol. Neither JSON nor imported projects
// can set it, even when user text exactly matches one of the sample strings.
export const seed = Symbol("DemoTrail defaults");
export class TrailError extends Error {}
export type Spot = { x: number; y: number; label: string; target: string; [seed]?: number | "Continue" };
export type Screen = {
  id: string;
  src: string;
  title: string;
  note: string;
  spots: Spot[];
  [seed]?: { title?: number; note?: number; image?: number; copies?: number; base?: string };
};
export type Trail = {
  title: string;
  frame: "Browser" | "Phone" | "None";
  accent: string;
  delay?: number;
  screens: Screen[];
  [seed]?: "Roam · A weekend outdoors" | "My product tour";
};
export const maxImageBytes = 75_000_000;
export function checkSize(screens: Screen[]) {
  if (screens.length > 50) throw new TrailError("Add up to 50 screens per tour.");
  if (screens.reduce((n, s) => n + s.src.length, 0) > maxImageBytes)
    throw new TrailError("This tour is too large. Try smaller screenshots.");
}
function copyTitle(title: string) {
  const suffixLength = translate("{title} copy", { title: "" }).length;
  const base = (title || translate("Untitled")).slice(0, 200 - suffixLength).replace(/[\uD800-\uDBFF]$/, "");
  return translate("{title} copy", { title: base });
}

export function duplicate(t: Trail, at: number, id: string): Trail {
  const s = t.screens[at];
  const screens = [...t.screens];
  screens.splice(at + 1, 0, {
    ...s,
    id,
    title: copyTitle(s.title),
    [seed]: { ...s[seed], base: s[seed]?.base ?? s.title, copies: (s[seed]?.copies ?? 0) + 1 },
    spots: s.spots.map((p) => ({ ...p, target: p.target === s.id ? id : p.target })),
  });
  checkSize(screens);
  return { ...t, screens };
}
export function validate(value: unknown): Trail {
  const t = value as Trail;
  if (
    !t ||
    typeof t.title !== "string" ||
    t.title.length > 200 ||
    !["Browser", "Phone", "None"].includes(t.frame) ||
    typeof t.accent !== "string" ||
    !/^#[a-f0-9]{6}$/i.test(t.accent) ||
    (t.delay !== undefined && (!Number.isInteger(t.delay) || t.delay < 2 || t.delay > 15)) ||
    !Array.isArray(t.screens) ||
    t.screens.length < 1 ||
    t.screens.length > 50
  )
    throw new TrailError("Choose a DemoTrail project with 1–50 screens.");
  const ids = new Set(t.screens.map((s) => s?.id));
  if (ids.size !== t.screens.length || ids.has(""))
    throw new TrailError("Invalid screen IDs.");
  const screens = t.screens.map((s) => {
    if (
      !s ||
      typeof s.id !== "string" ||
      s.id.length > 128 ||
      typeof s.title !== "string" ||
      s.title.length > 200 ||
      typeof s.note !== "string" ||
      s.note.length > 2000 ||
      typeof s.src !== "string" ||
      !/^data:image\/(png|jpeg|webp|svg\+xml);base64,[a-z0-9+/]+={0,2}$/i.test(
        s.src,
      ) ||
      !Array.isArray(s.spots) ||
      s.spots.length > 30
    )
      throw new TrailError("Invalid screen data.");
    const spots = s.spots.map((p) => {
      if (
        !p ||
        typeof p.label !== "string" ||
        p.label.length > 160 ||
        (p.target !== "" && !ids.has(p.target)) ||
        ![p.x, p.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
      )
        throw new TrailError("Invalid hotspot.");
      return { label: p.label, x: p.x, y: p.y, target: p.target };
    });
    return { id: s.id, title: s.title, src: s.src, note: s.note, spots };
  });
  checkSize(screens);
  return { title: t.title, accent: t.accent, frame: t.frame, delay: t.delay, screens };
}
export function removeScreen(t: Trail, id: string): Trail {
  return {
    ...t,
    screens: t.screens
      .filter((s) => s.id !== id)
      .map((s) => ({
        ...s,
        spots: s.spots.map((p) => (p.target === id ? { ...p, target: "" } : p)),
      })),
  };
}
export function demo(lang = locale()): Trail {
  const screens = ["Find a trail", "Check the route", "Save your hike"].map(
    (title, i) => ({
      [seed]: { title: i, note: i, image: i },
      title: translate(title),
      id: String(i + 1),
      src: sampleImage(i, lang),
      note: translate([
        "Discover a weekend hike in the mountain guide.",
        "Check the difficulty, distance and elevation before you set out.",
        "Your route is ready. Take another look anytime.",
      ][i]),
      spots: [{
        [seed]: i,
        x: 88,
        y: 82.5,
        label: translate(["Explore this trail", "Save this route", "Start again"][i]),
        target: i === 2 ? "1" : "",
      }],
    }),
  );
  return {
    [seed]: "Roam · A weekend outdoors",
    title: translate("Roam · A weekend outdoors"),
    frame: "Browser",
    accent: "#6651df",
    screens,
  };
}

// Resolve defaults for the current language without adding a history entry.
// Keep imported and restored projects as the same object for draft tracking.
export function present(trail: Trail, example: Trail): Trail {
  if (!trail[seed] && !trail.screens.some(s => s[seed] || s.spots.some(p => p[seed] !== undefined))) return trail;
  return {
    ...trail,
    title: trail[seed] ? translate(trail[seed]) : trail.title,
    screens: trail.screens.map((s) => {
      const defaults = s[seed];
      let title = defaults?.title === undefined ? defaults?.base ?? s.title : example.screens[defaults.title].title;
      for (let i = 0; i < (defaults?.copies ?? 0); i++) title = copyTitle(title);
      return {
        ...s,
        title,
        note: defaults?.note === undefined ? s.note : example.screens[defaults.note].note,
        src: defaults?.image === undefined ? s.src : example.screens[defaults.image].src,
        spots: s.spots.map(p => {
          const from = p[seed];
          if (from === undefined) return p;
          return { ...p, label: from === "Continue" ? translate(from) : example.screens[from].spots[0].label };
        }),
      };
    }),
  };
}

// An open sandboxed preview can reload after a language change in another tab.
// Its private channel exchanges only slide indices and playback state, and is
// omitted entirely from standalone exports.
const previewScript = `
 let port;
 function remember(){port?.postMessage({index:i,path:historyStack,playing:!!timer})}
 window.addEventListener('message',e=>{
   if(e.source!==window.parent || e.data?.type!=='demotrail-preview' || !e.ports[0] || port)return;
   port=e.ports[0];
   const state=e.data.state,valid=n=>Number.isInteger(n)&&n>=0&&n<list.length;
   if(!state||!valid(state.index)||!Array.isArray(state.path)||!state.path.every(valid))return;
   i=state.index;
   for(const n of state.path)historyStack.push(n);
   render();
   if(state.playing && i<list.length-1)q('#play').click();
 });
`;

export function generate(input: Trail, preview = false) {
  const t = validate(input);
  const labels = {
    play: translate("Auto play"),
    pause: translate("Pause"),
    next: translate("Next →"),
    replay: translate("Replay"),
    fallback: translate("Continue"),
  };
  const remember = preview ? "remember();" : "";
  const lang = locale();
  const direction = rtl() ? "rtl" : "ltr";
  return `<!doctype html><html lang="${html(lang)}" dir="${direction}"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(t.title)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:#f5f5fa;font:15px system-ui;color:#222337;--c:${t.accent}}
 main{margin:auto;max-width:1120px;padding:clamp(16px,3vw,42px)}
 header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{margin-bottom:22px}
 b{margin-inline-end:auto;overflow-wrap:anywhere}
 button{max-width:100%;overflow-wrap:anywhere;font:inherit;cursor:pointer;color:inherit;border:1px solid #dad9e5;border-radius:16px;background:white;padding:10px 16px;font-weight:600}
 button:hover{border-color:#303347}button:disabled{cursor:default;opacity:.4}
 article{position:relative;display:inline-block;max-width:100%;line-height:0}
 #stage{text-align:center;padding:6px 16px}
 #image{max-width:100%;max-height:63vh;width:auto;height:auto;display:block}
 .Browser{border:7px solid white;border-top:30px solid white;border-radius:15px;box-shadow:0 8px 32px #27326020}.Browser:before{content:'●  ●  ●';color:#c2c3d0;position:absolute;top:-16px;left:8px}
 .Phone{border:9px solid #23232b;border-radius:28px}.Phone img{border-radius:19px}
 .pin{position:absolute;transform:translate(-50%,-50%);background:var(--c);border:3px solid white;padding:0;width:29px;height:29px;box-shadow:0 0 0 7px color-mix(in srgb,var(--c) 32%,transparent),0 3px 10px #1114}
 .pin span{position:absolute;bottom:38px;padding:10px;font-size:13px;line-height:1.25;background:#161720;color:white;white-space:normal;width:max-content;max-width:35vw;overflow-wrap:anywhere;border-radius:8px;left:50%;transform:translateX(-50%);display:none}
 .pin span{max-height:20vh;overflow:hidden;pointer-events:none}
 .pin:hover span,.pin:focus span,#shot:not(:has(.pin:hover,.pin:focus)) .pin:first-of-type span{display:block}
 .pin:hover,.pin:focus{z-index:5}
 footer{margin-top:28px}footer section{margin-inline-end:auto;flex:1 1 250px;overflow-wrap:anywhere}
 h1{font-size:23px;margin:0}p{color:#626275;margin:5px 0;white-space:pre-wrap}
 @media(max-width:540px){header b{flex-basis:100%}header,footer{gap:8px}button{padding:9px 12px}#stage{padding-inline:6px}footer section{flex-basis:100%}}
 #next{background:#212236;color:white}
 progress{width:100%;height:6px;accent-color:var(--c);margin:16px 0}
 @media(prefers-reduced-motion:no-preference){.enter{animation:enter .36s ease-out}@keyframes enter{from{opacity:0;transform:scale(.975)}}}
 </style><main><header><b><bdi>${html(t.title)}</bdi></b><span id="count" dir="ltr"></span><button id="play">${html(labels.play)}</button><button id="restart">${html(translate("Restart"))}</button></header><div id="stage"><article class="${t.frame}" id="shot"></article></div><footer><section aria-live="polite"><h1 dir="auto" tabindex="-1"></h1><p dir="auto"></p></section><button id="back">${html(translate("Back"))}</button><button id="next">${html(labels.next)}</button></footer><progress aria-label="${html(translate("Tour progress"))}"></progress></main>
 <script>
 const list=${payload(t.screens)},q=s=>document.querySelector(s),shot=q('#shot'),historyStack=[];
 const labels=${payload(labels)},numbers=new Intl.NumberFormat(document.documentElement.lang);
 const isRTL=document.documentElement.dir==='rtl';
 let i=0,timer=0;
 ${preview ? previewScript : ""}
 function stop(){clearInterval(timer);timer=0;q('#play').textContent=labels.play;${remember}}
 function go(j){historyStack.push(i);i=j;render()}
 function render(){
 const s=list[i];q('#count').textContent=numbers.format(i+1)+' / '+numbers.format(list.length);q('h1').textContent=s.title;q('p').textContent=s.note;
 q('progress').value=(i+1)/list.length;q('#back').disabled=!historyStack.length;q('#next').textContent=i===list.length-1?labels.replay:labels.next;
 shot.replaceChildren();const img=new Image();img.id='image';img.className='enter';img.alt=s.title;img.src=s.src;shot.append(img);
 s.spots.forEach((p,n)=>{
 const b=document.createElement('button'),label=document.createElement('span');b.className='pin';b.style.left=p.x+'%';b.style.top=p.y+'%';
 label.dir='auto';label.textContent=p.label||labels.fallback;b.setAttribute('aria-label',label.textContent);if(p.x>67)label.style.transform='translateX(-95%)';if(p.x<33)label.style.transform='translateX(-5%)';if(p.y<23){label.style.top='38px';label.style.bottom='auto'}
 b.append(label);b.onclick=e=>{stop();go(p.target?list.findIndex(a=>a.id===p.target):(i+1)%list.length);if(!e.detail)(q('.pin')||q('h1')).focus()};shot.append(b)
 });
 ${remember}
 }
 q('#back').onclick=()=>{stop();i=historyStack.pop()??0;render()};
 q('#restart').onclick=()=>{stop();historyStack.length=0;i=0;render()};
 q('#next').onclick=()=>{stop();go((i+1)%list.length)};
 q('#play').disabled=list.length<2;
 q('#play').onclick=()=>{if(timer)return stop();if(i===list.length-1)q('#restart').click();q('#play').textContent=labels.pause;timer=setInterval(()=>{go(i+1);if(i===list.length-1)stop()},${(t.delay ?? 4)*1000});${remember}}
 document.addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;if(e.key==='ArrowLeft')q(isRTL?'#next':'#back').click();if(e.key==='ArrowRight')q(isRTL?'#back':'#next').click()});render();
 </script></html>`;
}
