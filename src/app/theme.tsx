"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

const never = () => () => undefined;

export function ThemeButton({ words = false }: { words?: boolean }) {
  useLocale();
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known in the browser. Until then the button looks the same as on the server.
  const known = useSyncExternalStore(never, () => true, () => false);
  const dark = known && resolvedTheme === "dark";
  return (
    <button type="button" className="round" aria-label={t("Toggle theme")} onClick={() => setTheme(dark ? "light" : "dark")}>
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
      {words ? <span aria-hidden="true">{dark ? t("Light") : t("Dark")}</span> : null}
    </button>
  );
}
