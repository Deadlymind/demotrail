"use client";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useRef } from "react";
import { DesignSwitch } from "@/design/DesignSwitch";
import { t } from "@/i18n";
import { LoadoutButton } from "@/kit";
import { useLocale } from "@/use-locale";
import { LanguageMenu } from "./language";
import { pages, product } from "./product";
import { ThemeButton } from "./theme";
import "./site.css";

function HomeLink() {
  return (
    <a href="/" className="home-link" translate="no">
      {/* Not /icon.svg: under that address the browser keeps the icon of the classic design. */}
      {/* biome-ignore lint/performance/noImgElement: a static export has no image service */}
      <img src={`/kit/icons/${product.id}.svg`} alt="" width={34} height={34} />
      <span>{product.name}</span>
    </a>
  );
}

function Header() {
  useLocale();
  const route = usePathname().replace(/\/?$/, "/");
  const menu = useRef<HTMLDialogElement>(null);
  const links = pages.map(({ href, title }) => (
    <li key={href}>
      <a href={href} aria-current={route === href ? "page" : undefined}>
        <span>{t(title)}</span>
      </a>
    </li>
  ));
  return (
    <header className="top">
      <HomeLink />
      <nav aria-label={t("Pages")}>
        {pages.map(({ href, title }) => (
          <a key={href} href={href} aria-current={route === href ? "page" : undefined}>
            {t(title)}
          </a>
        ))}
      </nav>
      <div className="top-end">
        <DesignSwitch here="new" />
        <LanguageMenu />
        <ThemeButton />
        <button type="button" className="round menu-button" aria-label={t("Menu")} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>
          <Menu size={24} aria-hidden="true" />
        </button>
        <LoadoutButton />
      </div>
      <dialog ref={menu} className="menu" aria-label={t("Menu")}>
        <div className="menu-top">
          <span translate="no">{product.name}</span>
          <button type="button" className="close" aria-label={t("Close")} onClick={() => menu.current?.close()}>
            <X size={26} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label={t("Pages")}>
          <ul>
            <li>
              <a href="/" aria-current={route === "/" ? "page" : undefined}>
                <span>{t("Home")}</span>
              </a>
            </li>
            {links}
          </ul>
        </nav>
        <DesignSwitch here="new" row className="menu-design" />
      </dialog>
    </header>
  );
}

function Footer() {
  useLocale();
  return (
    <footer className="page foot">
      <p>{t("Your pictures stay on your device. Nothing is uploaded.")}</p>
      <a href="/privacy/">{t("Privacy")}</a>
      <a href="/faq/">{t("FAQ")}</a>
      <a href={product.source}>{t("View source")}</a>
      <a href="https://deadlymind.com/en/loadout" translate="no">
        Loadout
      </a>
    </footer>
  );
}

export function Frame({ children }: { children: ReactNode }) {
  useLocale();
  return (
    <>
      <a href="#content" className="skip">
        {t("Skip to the content")}
      </a>
      <Header />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </>
  );
}
