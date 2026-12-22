"use client";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** The page that stands where no page is. */
export function RoadEnd() {
  useLocale();
  return (
    <div className="page road-end">
      <div className="plate">
        <h1>{t("The road ends here")}</h1>
        <p>{t("There is no page at this address. Perhaps it moved, or a letter got lost.")}</p>
        <nav aria-label={t("Ways back")}>
          <a href="/">{t("Home")}</a>
          <a href="/editor/">{t("Editor")}</a>
          <a href="/guide/">{t("How it works")}</a>
        </nav>
      </div>
      <i className="barrier" aria-hidden="true" />
    </div>
  );
}
