import { type Show, makePlayer, type PlayerWords } from "./player";
import { playerCss } from "./player-css";
import { makeStage } from "./stage";
import { makeWays } from "./ways";

// The one file a tour travels in. It carries its pictures, its letters and the
// player, and a rule that forbids it to load anything else.

const escape = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
/** JSON that can stand inside a script. */
const inScript = (value: unknown) => JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (sign) => `\\u${sign.charCodeAt(0).toString(16).padStart(4, "0")}`);

export const contentRule = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

/** The player as a script that needs nothing else. */
export function playerScript(show: Show, words: PlayerWords): string {
  const code = `"use strict";const stage=(${makeStage})(),ways=(${makeWays})();(${makePlayer})(stage,ways)(document.getElementById("tour"),${inScript(show)},${inScript(words)},{keys:true})`;
  return code.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
}

export function pageOf(show: Show, words: PlayerWords & { needsScript: string }, fontFaces = ""): string {
  const { needsScript, ...rest } = words;
  const font = fontFaces ? `--dt-font:"Tour",system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;` : "";
  const paper = show.ground === "sign" ? show.sign : show.ground === "dark" ? "#0a1430" : "#eef3fc";
  return `<!doctype html>
<html lang="${escape(show.lang)}"${show.right ? ' dir="rtl"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${contentRule}">
<title>${escape(show.title)}</title>
<style>${fontFaces}
html,body{height:100%;margin:0;background:${paper}}
body{${font}display:grid;grid-template-rows:auto minmax(0,1fr);height:100vh;height:100dvh;font-family:var(--dt-font,system-ui,sans-serif)}
h1{margin:0;padding:18px 22px 0;font-size:20px;font-weight:900;line-height:1.2;color:var(--h)}
@media (max-width:640px),(max-height:560px){h1{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%)}}
#tour{grid-row:2;min-height:0}
${playerCss.trim()}</style>
</head>
<body style="--h:${show.ground === "light" ? "#0a1b3d" : "#ffffff"}">
<h1>${escape(show.title)}</h1>
<main id="tour"><noscript>${escape(needsScript)}</noscript></main>
<script>${playerScript(show, rest)}</script>
</body>
</html>
`;
}
