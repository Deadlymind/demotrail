import { localized } from "../app/language";
import { useEffect, useState } from "react";
import { validate, type Trail } from "./trail";

function disk(value?: Trail | null) {
  return new Promise<Trail | undefined>((resolve, reject) => {
    const request = indexedDB.open("demotrail", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("projects");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("projects", value === undefined ? "readonly" : "readwrite");
        const store = tx.objectStore("projects");
        const read = value === undefined ? store.get("draft") : undefined;
        if (value === null) store.delete("draft");
        else if (value) store.put(value, "draft");
        tx.oncomplete = () => resolve(read?.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

export function useDraft(trail: Trail, restore: (t: Trail) => void) {
  const [enabled, enable] = useState(false);
  const [saved, remember] = useState<Trail>();
  const [status, report] = useState("Checking drafts…");

  const failure = "Could not save locally. Download a project copy.";
  useEffect(() => {
    let active = true;
    disk().then((draft) => {
      if (!active) return;
      if (draft) {
        const data = validate(draft);
        remember(data);
        if (!new URLSearchParams(location.search).has("sample")) {
          restore(data);
          enable(true);
          report("Draft restored");
          return;
        }
      }
      report("");
    }).catch(() => { if (active) report("Local draft unavailable"); });
    return () => { active = false; };
  }, [restore]);
  useEffect(() => {
    if (!enabled || !trail.screens.length || saved === trail) return;
    let active = true;
    report("Saving…");
    const timer = setTimeout(() => {
      disk(trail).then(() => {
        if (active) {
          remember(trail);
          report("Draft saved");
        }
      }).catch(() => { if (active) report(failure); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [enabled, trail, saved]);

  function clear() {
    if (!confirm(localized("Delete the saved draft from this device? Your open tour will stay here."))) return;
    enable(false);
    report("Removing…");
    disk(null).then(() => { remember(undefined); report(""); })
      .catch(() => report("Could not remove draft"));
  }
  function toggle() {
    if (enabled) return clear();
    if (saved && !confirm(localized("Replace the saved draft with this tour?"))) return;
    enable(true);
  }
  const waiting = status === "Checking drafts…";
  return {
    waiting, enabled, toggle, clear, status: enabled && !trail.screens.length ? "Last non-empty draft kept" : status,
    disabled: waiting || status === "Removing…" || (!enabled && !trail.screens.length),
    available: !enabled && saved,
    resume: () => {
      if (saved && confirm(localized("Replace this tour with your saved draft?"))) {
        restore(saved);
        enable(true);
        report("Draft restored");
      }
    },
    pause: () => { enable(false); report(""); },
  };
}
