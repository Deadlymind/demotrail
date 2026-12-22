import type { PlayerWords } from "@/engine/player";
import { t } from "@/i18n";

/** What the player says, in the language that is chosen right now. */
export const playerWords = (): PlayerWords & { needsScript: string } => ({
  next: t("Next"),
  again: t("Start again"),
  back: t("Back"),
  play: t("Play by itself"),
  pause: t("Pause"),
  full: t("Full screen"),
  count: t("{at} of {all}"),
  route: t("Stops of this tour"),
  picture: t("Picture: {title}"),
  goTo: t("Go to {title}"),
  stop: t("Stop {number}"),
  whole: t("Show the whole picture"),
  near: t("Come closer"),
  arrived: t("You have arrived"),
  opens: t("opens in a new tab"),
  needsScript: t("This tour needs JavaScript. Please allow it for this page."),
});
