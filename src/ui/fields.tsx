"use client";
import { type ReactNode, useEffect, useId, useState } from "react";
import { t } from "@/i18n";
import "./fields.css";

const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));

type RangeProps = { label: string; value: number; min: number; max: number; step?: number; unit?: string; note?: string; onChange: (value: number) => void };

/** A slider with a number beside it. The number can be typed, and a wrong one is put right on leaving. */
export function Range({ label, value, min, max, step = 1, unit, note, onChange }: RangeProps) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const type = (typed: string) => {
    setText(typed);
    const number = Number(typed.replace(",", "."));
    if (typed.trim() && Number.isFinite(number) && number >= min && number <= max) onChange(Math.round(number / step) * step);
  };
  const leave = () => {
    const number = Number(text.replace(",", "."));
    const fixed = text.trim() && Number.isFinite(number) ? clamp(number, min, max) : value;
    setText(String(fixed));
    if (fixed !== value) onChange(fixed);
  };
  return (
    <div className="range">
      <label htmlFor={id}>{label}</label>
      <span className="range-number">
        <input id={id} inputMode="decimal" value={text} onChange={(event) => type(event.currentTarget.value)} onBlur={leave} autoComplete="off" />
        {unit ? <span aria-hidden="true">{unit}</span> : null}
      </span>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ "--part": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} onChange={(event) => onChange(Number(event.currentTarget.value))} />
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

export function Choice<T extends string>({ legend, name, value, options, onChange }: { legend: string; name: string; value: T; options: readonly { value: T; label: ReactNode }[]; onChange: (value: T) => void }) {
  return (
    <fieldset className="choice">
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
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const type = (typed: string) => {
    setText(typed);
    const clean = typed.trim().replace(/^#?/, "#").toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(clean)) onChange(clean);
    else if (/^#[0-9a-f]{3}$/.test(clean)) onChange(`#${[...clean.slice(1)].map((digit) => digit + digit).join("")}`);
  };
  return (
    <div className="colour">
      <label htmlFor={id}>{label}</label>
      <div className="colour-row">
        <input type="color" aria-label={t("{name}, choose freely", { name: label })} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
        <input id={id} className="field" value={text} maxLength={7} spellCheck={false} autoComplete="off" onChange={(event) => type(event.currentTarget.value)} onBlur={() => setText(value)} />
        {swatches.map(({ colour, name }) => (
          <button key={colour} type="button" aria-label={t(name)} title={t(name)} aria-pressed={colour === value} style={{ background: colour }} onClick={() => onChange(colour)} />
        ))}
      </div>
    </div>
  );
}
