"use client";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { t } from "@/i18n";
import "./fields.css";

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

/**
 * What stands in a field while somebody types in it. Nothing rewrites it before they are done:
 * `take` gets the text when they leave the field or press Enter. Escape gives up.
 */
function useTyped(shown: string, take: (text: string) => void) {
  const [typed, setTyped] = useState<string | null>(null);
  const gaveUp = useRef(false);
  const finish = () => {
    if (typed !== null && !gaveUp.current) take(typed);
    gaveUp.current = false;
    setTyped(null);
  };
  return {
    value: typed ?? shown,
    type: (text: string) => {
      gaveUp.current = false;
      setTyped(text);
    },
    onBlur: finish,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter") finish();
      if (event.key !== "Escape") return;
      // The editor takes the focus away on Escape, and that would count as leaving.
      gaveUp.current = true;
      setTyped(null);
    },
  };
}

type RangeProps = { label: string; value: number; min: number; max: number; step?: number; unit?: string; note?: string; onChange: (value: number) => void };

/** A slider with a number beside it. The slider goes in steps, a typed number is taken as it is. */
export function Range({ label, value, min, max, step = 1, unit, note, onChange }: RangeProps) {
  const id = useId();
  const { type, ...typing } = useTyped(String(value), (text) => {
    const number = Number(text.trim().replace(",", "."));
    const fixed = text.trim() && Number.isFinite(number) ? Math.round(clamp(number, min, max) * 100) / 100 : value;
    if (fixed !== value) onChange(fixed);
  });
  // A number between two steps keeps the slider beside it: it then goes in finer ones.
  const steps = (value - min) / step;
  const onStep = Math.abs(steps - Math.round(steps)) < 0.001;
  return (
    <div className="range">
      <label htmlFor={id}>{label}</label>
      <span className="range-number">
        <input id={id} inputMode="decimal" autoComplete="off" {...typing} onChange={(event) => type(event.currentTarget.value)} />
        {unit ? <span aria-hidden="true">{unit}</span> : null}
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={onStep ? step : Number.isInteger(value) ? 1 : 0.01} value={value} style={{ "--part": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(event) => onChange(Number(event.currentTarget.value))} />
      {note ? <small>{note}</small> : null}
    </div>
  );
}

export function Toggle({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" aria-checked={checked} checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} />
      <i aria-hidden="true" />
      <span>
        {label}
        {note ? <small>{note}</small> : null}
      </span>
    </label>
  );
}

/** `even` gives every option the same width. */
export function Choice<T extends string>({ legend, name, value, options, even = false, onChange }: { legend: string; name: string; value: T; options: readonly { value: T; label: ReactNode }[]; even?: boolean; onChange: (value: T) => void }) {
  return (
    <fieldset className={even ? "choice even" : "choice"}>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A colour from the palette of the browser, from a few swatches, or typed. */
export function Colour({ label, value, swatches, onChange }: { label: string; value: string; swatches: readonly { colour: string; name: string }[]; onChange: (value: string) => void }) {
  const id = useId();
  // Six digits count at once, so the picture follows. Three may be half of six, so they wait.
  const take = (text: string, isDone: boolean) => {
    const digits = text.trim().replace(/^#/, "").toLowerCase();
    const long = isDone && /^[0-9a-f]{3}$/.test(digits) ? [...digits].map((digit) => digit + digit).join("") : digits;
    if (/^[0-9a-f]{6}$/.test(long) && `#${long}` !== value) onChange(`#${long}`);
  };
  const { type, ...typing } = useTyped(value, (text) => take(text, true));
  return (
    <div className="colour">
      <label htmlFor={id}>{label}</label>
      <div className="colour-row">
        <input type="color" aria-label={t("{name}, choose freely", { name: label })} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
        <input
          id={id}
          className="field"
          dir="ltr"
          maxLength={9}
          spellCheck={false}
          autoComplete="off"
          {...typing}
          onChange={(event) => {
            type(event.currentTarget.value);
            take(event.currentTarget.value, false);
          }}
        />
      </div>
      <div className="swatches">
        {swatches.map(({ colour, name }) => (
          <button key={colour} type="button" aria-label={t(name)} title={t(name)} aria-pressed={colour === value} style={{ background: colour }} onClick={() => onChange(colour)} />
        ))}
      </div>
    </div>
  );
}
