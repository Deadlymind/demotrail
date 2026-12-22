import { locale } from "@/i18n";

/** Dates and times as the visitor writes them. The English of this site is British. */
export const when = (at: number, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(locale() === "en" ? "en-GB" : locale(), options).format(at);
