"use client";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";
import "./pages.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  useLocale();
  return (
    <div className="page road-end">
      <div className="plate">
        <h1>{t("Something broke down here")}</h1>
        <p>{t("Your last saved tour is still on this device. Try again, and if that does not help, load the page anew.")}</p>
        <div className="row">
          <button type="button" className="button main" onClick={reset}>
            {t("Try again")}
          </button>
          <button type="button" className="button" onClick={() => location.reload()}>
            {t("Load the page anew")}
          </button>
        </div>
      </div>
    </div>
  );
}
