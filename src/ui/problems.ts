import { TrailError } from "@/engine/trail";
import { t } from "@/i18n";
import { toast } from "@/kit";

/** What went wrong, in words that help. */
export const explain = (problem: unknown): string => {
  if (problem instanceof TrailError) return t(problem.message, problem.values);
  return problem instanceof Error && problem.name === "QuotaExceededError" ? t("This device has no room left to save the tour.") : t("That did not work. Try again with another file.");
};

/** Names a file that was left out while the others came in. */
export const leftOut = (name: string): void => {
  toast.error(t("Left out {name}. This browser cannot read it, or it is larger than 16 MB.", { name }));
};
