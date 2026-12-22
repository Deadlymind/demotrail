import { rtl, t } from "../i18n";
import { html } from "./files";

// The illustration and hotspot keep the same coordinates in every language.
// Size each text run within its own column, including wider CJK glyphs.
export function sampleImage(i: number, lang: string, marker = false) {
  const right = rtl();
  const direction = right ? "rtl" : "ltr";
  function text(value: string, x: number, y: number, width: number, size: number, bold = false) {
    let units = 0;
    for (const c of value) {
      if (/\p{Mark}/u.test(c)) continue;
      units += /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(c)
        ? 1.04 : /[ilI .,·]/.test(c) ? 0.32 : /\p{Uppercase_Letter}/u.test(c) ? 0.79 : 0.62;
    }
    const px = Math.min(size, Math.floor(width / Math.max(1, units)));
    return `<text x="${right ? x + width : x}" y="${y}" direction="${direction}" font-size="${px}" font-weight="${bold ? 700 : 400}">${html(value)}</text>`;
  }
  function metric(n: number, unit: "hour" | "kilometer" | "meter") {
    if (lang === "en") return n + " " + { hour: "h", kilometer: "km", meter: "m" }[unit];
    return new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay: "short" }).format(n);
  }
  const page = new Intl.NumberFormat(lang, { minimumIntegerDigits: 2 }).format(4);
  const image = `<svg xmlns="http://www.w3.org/2000/svg" xml:lang="${html(lang)}" viewBox="0 0 1080 625" width="1080" height="625">
 <defs>
 <linearGradient id="air" x2="0" y2="1"><stop stop-color="#efaa77"/><stop offset=".7" stop-color="#ffe7b0"/></linearGradient>
 <pattern id="trees" width="48" height="110" patternUnits="userSpaceOnUse"><path fill="#163d39" d="M4 110L25 35 49 110Z M-6 110L0 60 14 110Z"/></pattern>
 </defs>
 <rect width="1080" height="625" fill="#faf8f2"/>
 <g font-family="Arial,sans-serif" fill="#14382d"><path d="M44 58L61 27 72 48 83 35 96 58Z" fill="#236659"/>
 <text x="106" y="55" font-size="30" font-weight="bold">Roam</text>
 ${text(t("Explore"), 507, 54, 136, 20)}
 ${text(t("Trail map"), 666, 54, 192, 20)}
 ${text(t("My trips"), 880, 54, 160, 20)}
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
 ${text(t("TRAIL GUIDE") + "  /  " + page, 623, 168, 406, 19)}
 ${text(t(["Alpine Lake", "Trail details", "Trip saved!"][i]), 618, 250, 410, 59, true)}
 ${text(t(["North Cascades", "Moderate · Loop", "Added to My trips"][i]), 623, 300, 406, 26)}
 <path d="M623 345H1013" stroke="#d7d7c5"/>
 ${text(metric(8.2, "kilometer"), 623, 397, 125, 28, true)}
 ${text(metric(3.5, "hour"), 766, 397, 115, 28, true)}
 ${text(metric(610, "meter"), 898, 397, 125, 28, true)}
 ${text(t("Distance"), 623, 430, 125, 19)}
 ${text(t("Time"), 766, 430, 115, 19)}
 ${text(t("Ascent"), 898, 430, 145, 19)}
 <rect x="623" y="480" width="390" height="73" rx="37" fill="#1a503d"/>
 <g fill="white">${text(t(["Explore trail", "Save route", "Back to trails"][i]), 656, 526, 252, 26, true)}</g>
 ${marker ? `<circle cx="950" cy="516" r="25" fill="#6651df" opacity=".4"/><circle cx="950" cy="516" r="16" fill="#6651df" stroke="white" stroke-width="2"/><text x="950" y="522" text-anchor="middle" fill="white" font-size="17">${new Intl.NumberFormat(lang).format(1)}</text>` : ""}
 </g></svg>`;
  return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(image)));
}
