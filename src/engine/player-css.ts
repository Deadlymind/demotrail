// How the player looks. The same rules style the tours on this site and go
// into every exported file, so everything is named and kept to `.dt`.
export const playerCss = `
.dt{position:relative;display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);height:100%;min-height:0;overflow:hidden;color:var(--dt-ink);background:var(--dt-paper);font-family:var(--dt-font,system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif);font-size:16px;line-height:1.4;text-align:start}
.dt *,.dt *::before,.dt *::after{box-sizing:border-box}
.dt [hidden]{display:none!important}
.dt p,.dt ol{margin:0;padding:0;list-style:none}
.dt button,.dt a{font:inherit;color:inherit;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dt button{border:0;background:none;padding:0}
.dt :focus-visible{outline:3px solid var(--dt-ink);outline-offset:3px;border-radius:4px}
.dt-icon{width:22px;height:22px;flex:none;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.dt[dir=rtl] .dt-icon-back,.dt[dir=rtl] :not([data-again])>.dt-icon-next{transform:scaleX(-1)}
.dt[dir] .dt-body[dir=ltr] .dt-icon-next{transform:none}
.dt[dir] .dt-body[dir=rtl] .dt-icon-next{transform:scaleX(-1)}

.dt-stage{position:relative;grid-row:2;min-height:0;overflow:hidden}
.dt-window{position:absolute;overflow:hidden;background:#fff}
.dt-glass{position:absolute;inset:var(--dt-bar) 0 0;overflow:hidden;direction:ltr}
.dt-bar{position:absolute;inset:0 0 auto;height:var(--dt-bar);display:none;align-items:center;gap:6px;padding:0 12px;background:#d5dff2}
.dt-bar i{flex:none;width:9px;height:9px;border-radius:50%;background:#93a5cc}
.dt-bar b{flex:0 1 46%;height:58%;margin-inline-start:10px;border-radius:99px;background:#fff}
.dt[data-frame=Browser] .dt-window{border:1px solid #93a5cc;border-radius:8px}
.dt[data-frame=Browser] .dt-bar{display:flex}
.dt[data-frame=Phone] .dt-window{border:var(--dt-edge) solid #0a1b3d;border-radius:34px;box-shadow:0 0 0 1px #5e74ae}
.dt[data-frame=Phone] .dt-glass{border-radius:24px}
.dt[data-frame=None] .dt-window{border-radius:4px}
.dt-picture{position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;user-select:none;-webkit-user-select:none}
.dt-shade{position:absolute;inset:0;width:100%;height:100%;fill:#0a1430;pointer-events:none}

.dt-marks{position:absolute;inset:0;pointer-events:none;direction:ltr}
.dt-mark{position:absolute;left:-24px;top:-24px;width:48px;height:48px;display:grid;place-items:center;border-radius:50%;pointer-events:auto}
.dt .dt-mark:focus-visible{border-radius:50%;outline:4px solid #fff;outline-offset:0;box-shadow:0 0 0 7px #0a1b3d}
.dt-disc{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:50%;background:var(--dt-accent);color:var(--dt-on-accent);font-weight:900;font-size:18px;line-height:1}
.dt-disc .dt-icon{width:20px;height:20px;stroke-width:3.2}
.dt-mark .dt-disc{box-shadow:0 0 0 3px #fff,0 3px 10px #0a1b3d73;transition:transform .15s}
.dt-mark:hover .dt-disc{transform:scale(1.12)}
.dt-ring{position:absolute;inset:-8px;width:64px;max-width:none;height:64px;fill:none;stroke:var(--dt-accent);stroke-width:4;stroke-linecap:round;stroke-dasharray:1;transform:rotate(-90deg);opacity:0}
.dt-mark .dt-ring{animation:dt-call 1.8s ease-out 1s 3}
.dt[data-playing] .dt-ring{opacity:1;stroke:#fff;animation:dt-stay var(--dt-stay) linear both}
.dt[data-playing] .dt-ring circle{stroke-dashoffset:0}
@keyframes dt-call{0%{opacity:.95;transform:rotate(-90deg) scale(.62)}100%{opacity:0;transform:rotate(-90deg) scale(1.35)}}
@keyframes dt-stay{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.dt-pointer{position:absolute;left:0;top:0;width:32px;height:36px;fill:#fff;stroke:#0a1b3d;stroke-width:2.2;stroke-linejoin:round;transform-origin:3px 3px;pointer-events:none;filter:drop-shadow(0 2px 3px #0a1b3d59)}

.dt-sign{position:absolute;left:0;top:0;min-width:150px;padding:19px 22px 18px;color:var(--dt-on-sign)}
.dt-sign[data-empty]{display:none}
.dt-plate{position:absolute;inset:0;width:100%;height:100%;overflow:visible;fill:var(--dt-sign)}
.dt-plate-line{fill:none;stroke:var(--dt-on-sign);stroke-width:2.5}
.dt-text,.dt-directions{position:relative}
.dt-sign[data-long] .dt-body{position:relative;max-height:calc(var(--dt-high) - 44px);padding-bottom:20px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:currentColor transparent;-webkit-mask-image:linear-gradient(#000 calc(100% - 26px),transparent);mask-image:linear-gradient(#000 calc(100% - 26px),transparent)}
.dt-title{font-size:23px;font-weight:900;line-height:1.12;letter-spacing:-.005em;text-wrap:balance;overflow-wrap:anywhere}
.dt-note{white-space:pre-line;text-wrap:pretty;overflow-wrap:anywhere}
.dt-title+.dt-note{margin-top:8px}
.dt-directions{display:grid;justify-items:start;gap:2px;margin:12px -8px -6px}
.dt-text:not(:has(>:not([hidden])))+.dt-directions{margin-top:-6px}
.dt-sign[data-long] .dt-directions{margin:12px 0 0}
.dt-direction{display:flex;align-items:center;gap:11px;min-height:44px;padding-block:5px;padding-inline:6px 14px;border-radius:99px;font-weight:700;line-height:1.2;text-align:start;overflow-wrap:anywhere}
.dt-direction:hover{background:color-mix(in srgb,var(--dt-on-sign) 16%,transparent)}
.dt .dt-sign :focus-visible{outline-color:var(--dt-on-sign);border-radius:99px}
.dt .dt-sign .dt-body:focus-visible{outline:none;border-radius:0}
.dt-sign:has(>.dt-body:focus-visible){outline:3px solid var(--dt-ink);outline-offset:4px;border-radius:14px}
.dt[data-look=callout] .dt-sign{padding:20px 20px 16px;color:#0a1b3d;border-top:7px solid var(--dt-accent)}
.dt[data-look=callout] .dt-plate{fill:#fff;filter:drop-shadow(0 0 0 #0a1b3d) drop-shadow(0 6px 16px #0a1b3d47)}
.dt[data-look=callout] .dt-sign :focus-visible{outline-color:#0a1b3d}
.dt[data-look=callout] .dt-direction:hover{background:#dce7fb}
.dt-leader{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:var(--dt-on-sign);stroke-width:8;stroke-linecap:round;pointer-events:none}
.dt-leader path+path{stroke:var(--dt-sign);stroke-width:4}
.dt[data-look=callout] .dt-leader{stroke:#0a1b3d;stroke-width:7}
.dt[data-look=callout] .dt-leader path+path{stroke:var(--dt-accent)}
.dt[data-look=subtitles] .dt-sign{padding:12px 24px 13px;text-align:center}
.dt[data-look=subtitles] .dt-title{font-size:19px;font-weight:800}
.dt[data-look=subtitles] .dt-note{font-size:19px;margin-top:2px}
.dt[data-look=subtitles] .dt-directions{display:flex;flex-wrap:wrap;justify-content:center;margin-top:6px}
.dt[data-look=bubble] .dt-title{font-size:20px;font-weight:800}

.dt-button{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;font-weight:700;white-space:nowrap}
.dt .dt-button{white-space:nowrap;overflow-wrap:normal}
.dt-reach{position:absolute;min-height:44px}
.dt .dt-reach{width:44px;padding:0;border-radius:6px;background:#fff;color:#0a1b3d;border:2px solid #0a1b3d}
.dt-reach span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.dt .dt-main{padding:0 24px;min-height:48px;border-radius:8px;background:var(--dt-accent);color:var(--dt-on-accent);font-weight:900;font-size:18px}
.dt-goal{position:absolute;inset:0;display:grid;place-items:center;background:#0a1430b8}
.dt-goal-plate{display:grid;justify-items:center;gap:18px;padding:34px 44px 36px;border-radius:14px;background:var(--dt-sign);color:var(--dt-on-sign);box-shadow:inset 0 0 0 5px var(--dt-sign),inset 0 0 0 8px var(--dt-on-sign);text-align:center}
.dt-goal .dt-title{font-size:30px}
.dt-goal .dt-main:focus-visible{outline-color:var(--dt-on-sign);border-radius:8px}

.dt-controls{grid-row:3;display:flex;align-items:center;gap:4px 18px;padding:12px 20px 16px}
.dt-controls .dt-button{padding:0 6px}
.dt .dt-controls .dt-main{padding:0 24px;margin-inline-start:auto}
.dt-count{font-variant-numeric:tabular-nums;white-space:nowrap}
.dt-controls button:disabled{opacity:.45;cursor:default}
.dt-play .dt-icon{fill:currentColor}
.dt-play[data-on] .dt-icon{fill:none;stroke-width:4}
.dt[data-narrow] .dt-controls{padding:10px 12px 12px;gap:2px}
.dt[data-narrow] .dt-controls .dt-button:not(.dt-main),.dt .dt-controls[data-signs] .dt-button:not(.dt-main){min-width:44px}
.dt[data-narrow] .dt-controls .dt-button:not(.dt-main) span,.dt .dt-controls[data-signs] .dt-button:not(.dt-main) span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.dt[data-narrow] .dt-controls .dt-main{padding:0 14px}
.dt[data-narrow] .dt-title{font-size:21px}
.dt[data-tiny] .dt-count,.dt[data-tiny] .dt-full{display:none}

.dt-line{grid-row:1;padding:16px 20px 12px}
.dt-track{position:relative;display:grid;grid-template-columns:repeat(var(--dt-all),minmax(0,1fr))}
.dt-track::before{content:"";position:absolute;top:18px;inset-inline:calc(50% / var(--dt-all));height:8px;border-radius:4px;background:var(--dt-rail)}
.dt-station{position:relative;display:grid!important;justify-items:center;width:100%;min-height:44px;font-size:15px;line-height:1.2;text-align:center}
.dt-station i{display:grid;width:44px;height:44px;place-items:center;pointer-events:none}
.dt-station i::before{content:"";width:20px;height:20px;border-radius:50%;background:var(--dt-paper);border:5px solid var(--dt-rail);transition:transform .15s}
.dt-been .dt-station i::before{background:var(--dt-rail)}
.dt-station:hover i::before{transform:scale(1.25)}
.dt-track[data-many] .dt-station:not(:hover) i::before{opacity:0}
.dt-station span{display:none;padding:0 6px;font-weight:700;overflow-wrap:anywhere}
.dt-track[data-names] .dt-station span{display:block}
.dt-station[aria-current] span{font-weight:900}
.dt-here{position:absolute;top:7px;inset-inline-start:calc((var(--dt-at) + .5) * 100% / var(--dt-all));width:30px;height:30px;margin-inline-start:-15px;border-radius:50%;border:7px solid var(--dt-accent);background:var(--dt-on-accent);box-shadow:0 0 0 3px var(--dt-rail);pointer-events:none;transition:inset-inline-start .8s cubic-bezier(.65,0,.35,1)}
.dt[data-narrow] .dt-line{padding:8px 8px 4px}
@media (prefers-reduced-motion:reduce){.dt *,.dt *::before{animation:none!important;transition:none!important}.dt[data-playing] .dt-ring circle{stroke-dashoffset:0}}
`;
