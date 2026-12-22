"use client";
import { ArrowDownToLine, ArrowUpToLine, CopyPlus, Crosshair, ImageUp, MoveLeft, MoveRight, Plus, SquareDashed, Trash2 } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { wordsOf } from "@/engine/stage";
import { type CoverKind, coverKinds, isAddress, limits, onPicture, theEnd, toAddress } from "@/engine/trail";
import { goal } from "@/engine/ways";
import { t } from "@/i18n";
import { chooseFiles, pictureTypes } from "@/ui/choose";
import { dirOf } from "@/ui/direction";
import { Range, Toggle } from "@/ui/fields";
import { nameOf } from "@/ui/RouteMap";
import type { Tour } from "./useTour";

/** Where a marker leads: another stop, the end, or out of the tour. */
function Target({ tour, index }: { tour: Tour; index: number }) {
  const { trail, at } = tour;
  const spot = trail.screens[at].spots[index];
  const id = useId();
  const isLink = isAddress(spot.target);
  const [asking, setAsking] = useState(false);
  const [text, setText] = useState(isLink ? spot.target : "");
  const web = asking || isLink;
  const isLast = at === trail.screens.length - 1;
  const wrong = web && text.trim() !== "" && !toAddress(text);
  return (
    <>
      <label className="labelled">
        <span>{t("Leads to")}</span>
        <select
          className="field"
          value={web ? "web" : spot.target || "next"}
          onChange={(event) => {
            const { value } = event.currentTarget;
            setAsking(value === "web");
            if (value === "web") {
              const address = toAddress(text);
              if (address) tour.editSpot(index, { target: address });
            } else tour.editSpot(index, { target: value === "next" ? "" : value });
          }}
        >
          <option value="next">{isLast ? t("Back to the start") : t("The next stop")}</option>
          {trail.screens.map((screen, one) =>
            one === at ? null : (
              <option key={screen.id} value={screen.id} data-user-content="">
                {`${one + 1}. ${nameOf(screen, one)}`}
              </option>
            ),
          )}
          <option value={theEnd}>{t("The end of the tour")}</option>
          <option value="web">{t("A web address")}</option>
        </select>
      </label>
      {web ? (
        <label className="labelled">
          <span>{t("Address")}</span>
          <input
            className="field"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            maxLength={limits.address}
            placeholder="https://"
            value={text}
            aria-invalid={wrong}
            aria-describedby={wrong ? id : undefined}
            onChange={(event) => {
              setText(event.currentTarget.value);
              const address = toAddress(event.currentTarget.value);
              if (address) tour.editSpot(index, { target: address }, "address");
            }}
          />
          {wrong ? (
            <small id={id} className="trouble">
              {t("Type a full address, for example example.com/help.")}
            </small>
          ) : (
            <small>{t("It opens in a new tab, and the tour stays open.")}</small>
          )}
        </label>
      ) : null}
    </>
  );
}

function Part({ title, action, children }: { title: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <section className="part">
      <header>
        <h3>{title}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Everything about the chosen stop: its words, its markers, its covers and what the presenter should not forget. Without `words` they stand elsewhere. */
export function StopPanel({ tour, kind, onKind, words }: { tour: Tour; kind: CoverKind; onKind: (kind: CoverKind) => void; words: boolean }) {
  const { trail, at, screen, pin, cover } = tour;
  if (!screen) return null;
  const { spots, covers } = screen;
  const count = trail.screens.length;
  const kinds: Record<CoverKind, string> = { solid: t("Bar"), blur: t("Blur"), pixels: t("Pixels") };
  const own = screen.zoom !== null;

  return (
    <div className="panel-parts">
      <div className="stop-tools" role="toolbar" aria-label={t("This stop")}>
        <button type="button" title={t("Move screen earlier")} disabled={at === 0} onClick={() => tour.move(at, at - 1)}>
          <MoveLeft size={21} aria-hidden="true" className="turns" />
          {t("Earlier")}
        </button>
        <button type="button" title={t("Move screen later")} disabled={at === count - 1} onClick={() => tour.move(at, at + 1)}>
          <MoveRight size={21} aria-hidden="true" className="turns" />
          {t("Later")}
        </button>
        <button type="button" title={t("Replace screenshot")} onClick={() => chooseFiles(pictureTypes, ([file]) => void tour.replacePicture(file))}>
          <ImageUp size={21} aria-hidden="true" />
          {t("Replace")}
        </button>
        <button type="button" title={count >= limits.screens ? t("Add up to 50 screens per tour.") : t("Duplicate screen")} disabled={count >= limits.screens} onClick={tour.duplicate}>
          <CopyPlus size={21} aria-hidden="true" />
          {t("Duplicate")}
        </button>
        <button type="button" title={t("Delete screen")} onClick={() => tour.remove()}>
          <Trash2 size={21} aria-hidden="true" />
          {t("Delete")}
        </button>
      </div>

      {words ? (
        <div className="part">
          <label className="labelled">
            <span>{t("Title")}</span>
            <input id="stop-title" className="field" data-user-content="" dir={dirOf(wordsOf(screen))} value={screen.title} maxLength={limits.title} placeholder={t("Stop {number}", { number: at + 1 })} onChange={(event) => tour.editScreen({ title: event.currentTarget.value }, "title")} />
          </label>
          <label className="labelled">
            <span>{t("Text")}</span>
            <textarea id="stop-note" className="field" data-user-content="" dir={dirOf(wordsOf(screen))} value={screen.note} maxLength={limits.note} rows={3} placeholder={t("What should people notice here?")} onChange={(event) => tour.editScreen({ note: event.currentTarget.value }, "note")} />
          </label>
        </div>
      ) : null}

      <Part
        title={t("Markers")}
        action={
          <button type="button" className="button" disabled={spots.length >= limits.spots} title={spots.length >= limits.spots ? t("Each stop can have up to 30 markers.") : undefined} onClick={tour.newSpot}>
            <Plus size={18} aria-hidden="true" />
            {t("Add a marker")}
          </button>
        }
      >
        {spots.length ? (
          <ol className="pins">
            {spots.map((spot, index) => {
              const to = goal(trail.screens, at, spot.target);
              const where = to === -2 ? spot.target.replace(/^(https?:\/\/|mailto:|tel:)/i, "") : to === -1 ? t("The end of the tour") : nameOf(trail.screens[to], to);
              const isOpen = index === pin;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: markers have no name of their own, and the fields inside belong to the place in the list
                <li key={`${screen.id} ${index} ${spots.length}`} data-open={isOpen || undefined}>
                  <button type="button" className="pin-head" aria-expanded={isOpen} onClick={() => tour.select(at, { pin: isOpen ? -1 : index })}>
                    <b aria-hidden="true">{spots.length > 1 ? index + 1 : <Crosshair size={17} strokeWidth={2.8} />}</b>
                    <span className="unseen">{t("Marker {number}", { number: index + 1 })}</span>
                    <span data-user-content="" dir={dirOf(spot.label || where)}>
                      {spot.label || where}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="pin-body">
                      <Target tour={tour} index={index} />
                      <label className="labelled">
                        <span>{t("Words beside it")}</span>
                        <input id="marker-label" className="field" data-user-content="" dir={dirOf(spot.label)} value={spot.label} maxLength={limits.label} placeholder={spots.length > 1 ? where : t("Only needed for a choice")} onChange={(event) => tour.editSpot(index, { label: event.currentTarget.value }, "label")} />
                      </label>
                      <div className="pair">
                        <Range label={t("Across")} unit="%" min={0.5} max={99.5} step={0.5} value={spot.x} onChange={(x) => tour.editSpot(index, onPicture(x, spot.y), "x")} />
                        <Range label={t("Down")} unit="%" min={0.5} max={99.5} step={0.5} value={spot.y} onChange={(y) => tour.editSpot(index, onPicture(spot.x, y), "y")} />
                      </div>
                      <div className="row">
                        {spots.length > 1 ? (
                          <button type="button" className="button bare" disabled={index === 0} title={t("The first marker shows the main way: the video, the Next button and playing by itself follow it.")} onClick={() => tour.lead(index)}>
                            <ArrowUpToLine size={18} aria-hidden="true" />
                            {index === 0 ? t("Main way") : t("Make it the main way")}
                          </button>
                        ) : null}
                        {to >= 0 && to !== at ? (
                          <button type="button" className="button bare" onClick={() => tour.select(to)}>
                            <ArrowDownToLine size={18} aria-hidden="true" className="sideways" />
                            {t("Go there")}
                          </button>
                        ) : null}
                        <button type="button" className="button bare" onClick={() => tour.removeSpot(index)}>
                          <Trash2 size={18} aria-hidden="true" />
                          {t("Remove")}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="hint">{at === count - 1 ? t("The last stop needs no marker. This is where the tour ends.") : t("Click in the picture where people should look. Without a marker they go on with the Next button.")}</p>
        )}
      </Part>

      <Part
        title={t("Covers")}
        action={
          <button
            type="button"
            className="button"
            disabled={covers.length >= limits.covers}
            title={covers.length >= limits.covers ? t("Each stop can have up to 30 covers.") : undefined}
            onClick={() => tour.newCover(kind)}
          >
            <SquareDashed size={18} aria-hidden="true" />
            {t("Cover something")}
          </button>
        }
      >
        {covers.length ? (
          <ol className="pins">
            {covers.map((one, index) => {
              const isOpen = index === cover;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: covers have no name of their own
                <li key={`${screen.id} ${index}`} data-open={isOpen || undefined}>
                  <button
                    type="button"
                    className="pin-head"
                    aria-expanded={isOpen}
                    onClick={() => {
                      tour.setMode("cover");
                      tour.select(at, { cover: isOpen ? -1 : index });
                    }}
                  >
                    <i aria-hidden="true" data-kind={one.kind} />
                    <span>{t("Cover {number}", { number: index + 1 })}</span>
                    <small>{kinds[one.kind]}</small>
                  </button>
                  {isOpen ? (
                    <div className="pin-body">
                      <fieldset className="choice">
                        <legend>{t("Kind of cover")}</legend>
                        {coverKinds.map((option) => (
                          <label key={option}>
                            <input
                              type="radio"
                              name="cover-kind"
                              checked={one.kind === option}
                              onChange={() => {
                                onKind(option);
                                tour.editCover(index, { kind: option });
                              }}
                            />
                            <span>{kinds[option]}</span>
                          </label>
                        ))}
                      </fieldset>
                      <p className="hint">{one.kind === "solid" ? t("A bar shows nothing at all. It is the safest choice.") : t("Colours still shine through. For passwords and numbers take the bar.")}</p>
                      <div className="row">
                        {count > 1 ? (
                          <button type="button" className="button bare" onClick={() => tour.coverAll(index)}>
                            <CopyPlus size={18} aria-hidden="true" />
                            {t("Put it on every stop")}
                          </button>
                        ) : null}
                        <button type="button" className="button bare" onClick={() => tour.removeCover(index)}>
                          <Trash2 size={18} aria-hidden="true" />
                          {t("Remove")}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="hint">{t("Names, addresses, prices: what you cover here is painted over in the file, so nobody can uncover it.")}</p>
        )}
      </Part>

      <div className="part">
        <Toggle label={t("A zoom of its own")} note={own ? undefined : t("The picture comes as close as at every other stop.")} checked={own} onChange={(on) => tour.editScreen({ zoom: on ? trail.zoom : null })} />
        {own ? <Range label={t("How close the picture comes")} unit="×" min={1} max={2.5} step={0.05} value={screen.zoom ?? 1} note={spots.length > 1 ? t("With several markers the picture stays back, so all of them are seen.") : undefined} onChange={(zoom) => tour.editScreen({ zoom: Math.round(zoom * 100) / 100 }, "zoom")} /> : null}
        <label className="labelled">
          <span>{t("Notes for you")}</span>
          <textarea className="field" data-user-content="" dir={dirOf(screen.talk)} value={screen.talk} maxLength={limits.talk} rows={2} placeholder={t("What you want to say when you present")} onChange={(event) => tour.editScreen({ talk: event.currentTarget.value }, "talk")} />
          <small>{t("You see them while presenting. They never go into the finished tour.")}</small>
        </label>
      </div>
    </div>
  );
}
