"use client";
import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";
import { t } from "@/i18n";
import "./dialog.css";

/** A window over the page. Escape, the cross and a click beside it close it. */
export function Dialog({ title, onClose, className = "", children }: { title: string; onClose: () => void; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same, the browser takes care of it
    <dialog
      ref={box}
      className={`window ${className}`}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="window-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="button icon bare" aria-label={t("Close")} onClick={() => box.current?.close()}>
            <X size={24} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
