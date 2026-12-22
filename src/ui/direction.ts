import { runsRight } from "@/engine/stage";
import { rtl } from "@/i18n";

/** How a visitor's words run in a field or a list, by the same rule as on the signs. */
export const dirOf = (text: string) => (runsRight(text, rtl()) ? "rtl" : "ltr");
