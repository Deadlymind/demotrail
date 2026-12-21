import { html, payload } from "./files";
export type Spot = { x: number; y: number; label: string; target: string };
export type Screen = {
  id: string;
  src: string;
  title: string;
  note: string;
  spots: Spot[];
};
export type Trail = {
  title: string;
  frame: "Browser" | "Phone" | "None";
  accent: string;
  delay?: number;
  screens: Screen[];
};
export const maxImageBytes = 75_000_000;
export function checkSize(screens: Screen[]) {
  if (screens.length > 50) throw Error("Add up to 50 screens per tour.");
  if (screens.reduce((n, s) => n + s.src.length, 0) > maxImageBytes)
    throw Error("This tour is too large. Try smaller screenshots.");
}
export function duplicate(t: Trail, at: number, id: string): Trail {
  const s = t.screens[at];
  const screens = [...t.screens];
  screens.splice(at + 1, 0, {
    ...s,
    id,
    title: (s.title || "Untitled").slice(0, 195) + " copy",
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
    throw Error("Choose a DemoTrail project with 1–50 screens.");
  const ids = new Set(t.screens.map((s) => s?.id));
  if (ids.size !== t.screens.length || ids.has(""))
    throw Error("Invalid screen IDs.");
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
      throw Error("Invalid screen data.");
    const spots = s.spots.map((p) => {
      if (
        !p ||
        typeof p.label !== "string" ||
        p.label.length > 160 ||
        (p.target !== "" && !ids.has(p.target)) ||
        ![p.x, p.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100)
      )
        throw Error("Invalid hotspot.");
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
export function demo(): Trail {
  const screens = ["Find a trail", "Check the route", "Save your hike"].map(
    (title, i) => {
      const image = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 625" width="1080" height="625">
 <defs>
 <linearGradient id="air" x2="0" y2="1"><stop stop-color="#efaa77"/><stop offset=".7" stop-color="#ffe7b0"/></linearGradient>
 <pattern id="trees" width="48" height="110" patternUnits="userSpaceOnUse"><path fill="#163d39" d="M4 110L25 35 49 110Z M-6 110L0 60 14 110Z"/></pattern>
 </defs>
 <rect width="1080" height="625" fill="#faf8f2"/>
 <g font-family="Arial,sans-serif" fill="#14382d"><path d="M44 58L61 27 72 48 83 35 96 58Z" fill="#236659"/>
 <text x="106" y="55" font-size="30" font-weight="bold">Roam</text>
 <g font-size="20"><text x="670" y="54">Explore</text><text x="790" y="54">Trail map</text><text x="917" y="54">My trips</text></g>
 <clipPath id="box"><rect x="40" y="95" width="531" height="488" rx="24"/></clipPath>
 <g clip-path="url(#box)"><rect x="40" y="95" width="540" height="488" fill="url(#air)"/>
 <circle cx="195" cy="233" r="79" fill="#fff4d2"/>
 <path fill="#cc7751" d="M0 437L126 310 186 327 390 142 505 290 544 241 640 330V610H0Z"/>
 <path fill="#ffcf8c" d="M235 283L390 142 347 268 329 236 304 271 295 245Z"/>
 <path fill="#955541" d="M0 330L155 404 300 319 335 331 390 142 413 288 544 360 620 315V600H0Z"/>
 <path fill="#517865" d="M0 317L252 447 342 423 500 306 630 258V600H0Z"/>
 <path fill="#204e41" d="M0 355L220 467 340 464 515 394 630 350V600H0Z"/>
 <path fill="#739d85" d="M0 451H616V600H0Z"/><path d="M170 480h160m-120 -18h145m-30 44h150" stroke="#e8d698" stroke-width="6"/>
 <path fill="#163d39" d="M0 436L345 574 566 475 630 410V600H0Z"/>
 <path fill="url(#trees)" d="M0 343L265 470V601H0ZM415 470L580 340V620H415Z"/>
 ${i === 1 ? '<path d="M107 512Q306 486 161 363T380 222" stroke="#fff" fill="none" stroke-dasharray="14 10" stroke-width="8"/><circle cx="380" cy="222" r="12" fill="#fff"/>' : ""}
 </g>
 <text x="623" y="168" font-size="19" letter-spacing="4">TRAIL GUIDE  /  04</text>
 <text x="618" y="250" font-size="59" font-weight="bold" letter-spacing="-2">${["Alpine Lake", "Trail details", "Trip saved!"][i]}</text>
 <text x="623" y="300" font-size="26">${["North Cascades", "Moderate · Loop", "Added to My trips"][i]}</text>
 <path d="M623 345H1013" stroke="#d7d7c5"/>
 <g font-weight="bold" font-size="28"><text x="623" y="397">8.2 km</text><text x="766" y="397">3.5 h</text><text x="898" y="397">610 m</text></g>
 <g font-size="19"><text x="623" y="430">Distance</text><text x="766" y="430">Time</text><text x="898" y="430">Ascent</text></g>
 <rect x="623" y="480" width="390" height="73" rx="37" fill="#1a503d"/><text x="663" y="526" fill="white" font-size="26" font-weight="bold">${["Explore trail", "Save route", "Back to trails"][i]}</text>
 </g></svg>`;
      return {
        title,
        id: String(i + 1),
        src:
          "data:image/svg+xml;base64," +
          btoa(unescape(encodeURIComponent(image))),
        note: [
          "Discover a weekend hike in the mountain guide.",
          "Check the difficulty, distance and elevation before you set out.",
          "Your route is ready. Take another look anytime.",
        ][i],
        spots: [
          {
            x: 88,
            y: 82.5,
            label: ["Explore this trail", "Save this route", "Start again"][i],
            target: i === 2 ? "1" : "",
          },
        ],
      };
    },
  );
  return {
    title: "Roam · A weekend outdoors",
    frame: "Browser",
    accent: "#6651df",
    screens,
  };
}
export function generate(input: Trail) {
  const t = validate(input);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${html(t.title)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:#f5f5fa;font:15px system-ui;color:#222337;--c:${t.accent}}
 main{margin:auto;max-width:1120px;padding:clamp(16px,3vw,42px)}
 header,footer{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{margin-bottom:22px}
 b{margin-right:auto;overflow-wrap:anywhere}
 button{font:inherit;cursor:pointer;color:inherit;border:1px solid #dad9e5;border-radius:16px;background:white;padding:10px 16px;font-weight:600}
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
 footer{margin-top:28px}footer section{margin-right:auto;flex:1 1 250px;overflow-wrap:anywhere}
 h1{font-size:23px;margin:0}p{color:#626275;margin:5px 0;white-space:pre-wrap}
 @media(max-width:540px){header b{flex-basis:100%}header,footer{gap:8px}button{padding:9px 12px}#stage{padding-inline:6px}footer section{flex-basis:100%}}
 #next{background:#212236;color:white}
 progress{width:100%;height:6px;accent-color:var(--c);margin:16px 0}
 @media(prefers-reduced-motion:no-preference){.enter{animation:enter .36s ease-out}@keyframes enter{from{opacity:0;transform:scale(.975)}}}
 </style><main><header><b>${html(t.title)}</b><span id="count"></span><button id="play">Auto play</button><button id="restart">Restart</button></header><div id="stage"><article class="${t.frame}" id="shot"></article></div><footer><section aria-live="polite"><h1 tabindex="-1"></h1><p></p></section><button id="back">Back</button><button id="next">Next →</button></footer><progress aria-label="Tour progress"></progress></main>
 <script>
 const list=${payload(t.screens)},q=s=>document.querySelector(s),shot=q('#shot'),historyStack=[];
 let i=0,timer=0;
 function stop(){clearInterval(timer);timer=0;q('#play').textContent='Auto play'}
 function go(j){historyStack.push(i);i=j;render()}
 function render(){
 const s=list[i];q('#count').textContent=(i+1)+' / '+list.length;q('h1').textContent=s.title;q('p').textContent=s.note;
 q('progress').value=(i+1)/list.length;q('#back').disabled=!historyStack.length;q('#next').textContent=i===list.length-1?'Replay':'Next →';
 shot.replaceChildren();const img=new Image();img.id='image';img.className='enter';img.alt=s.title;img.src=s.src;shot.append(img);
 s.spots.forEach((p,n)=>{
 const b=document.createElement('button'),label=document.createElement('span');b.className='pin';b.style.left=p.x+'%';b.style.top=p.y+'%';
 label.textContent=p.label||'Continue';b.setAttribute('aria-label',label.textContent);if(p.x>67)label.style.transform='translateX(-95%)';if(p.x<33)label.style.transform='translateX(-5%)';if(p.y<23){label.style.top='38px';label.style.bottom='auto'}
 b.append(label);b.onclick=e=>{stop();go(p.target?list.findIndex(a=>a.id===p.target):(i+1)%list.length);if(!e.detail)(q('.pin')||q('h1')).focus()};shot.append(b)
 });
 }
 q('#back').onclick=()=>{stop();i=historyStack.pop()??0;render()};
 q('#restart').onclick=()=>{stop();historyStack.length=0;i=0;render()};
 q('#next').onclick=()=>{stop();go((i+1)%list.length)};
 q('#play').disabled=list.length<2;
 q('#play').onclick=()=>{if(timer)return stop();if(i===list.length-1)q('#restart').click();q('#play').textContent='Pause';timer=setInterval(()=>{go(i+1);if(i===list.length-1)stop()},${(t.delay ?? 4)*1000})}
 document.addEventListener('keydown',e=>{if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return;if(e.key==='ArrowLeft')q('#back').click();if(e.key==='ArrowRight')q('#next').click()});render();
 </script></html>`;
}
