"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { plural, t } from "@/i18n";
import { readKey, toast } from "@/kit";
import { useLocale } from "@/use-locale";
import { draftKey, forgetEverything, shelf } from "@/workspace/store";

/** Says what is kept on this device, and removes it. */
function Clear() {
  const [count, setCount] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  const look = async () => {
    const draft = await readKey(draftKey).catch(() => undefined);
    setCount((await shelf()).length + (draft ? 1 : 0));
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks once when the page opens
  useEffect(() => {
    void look();
  }, []);
  const clear = async () => {
    if (!sure) {
      setSure(true);
      return;
    }
    setSure(false);
    try {
      await forgetEverything();
      toast.success(t("Cleared. No tour is kept on this device."));
    } catch {
      toast.error(t("The browser did not allow it. Clear the site data in its settings instead."));
    }
    void look();
  };
  return (
    <div className="clear">
      <p aria-live="polite">{count === null ? t("Looking for saved tours") : count ? plural(count, "{count} tour is saved on this device.", "{count} tours are saved on this device.") : t("No tour is saved on this device.")}</p>
      <button type="button" className="button" disabled={!count} onClick={() => void clear()} onBlur={() => setSure(false)}>
        <Trash2 size={20} aria-hidden="true" />
        {sure ? t("Yes, delete them for good") : t("Clear saved work")}
      </button>
    </div>
  );
}

export function Privacy() {
  useLocale();
  return (
    <div className="page words privacy">
      <header>
        <h1>{t("Your pictures stay here")}</h1>
        <p className="lead">{t("DemoTrail has no server that could receive your screenshots. Everything happens in this browser, on this device.")}</p>
      </header>
      <div className="privacy-body">
        <section>
          <h2>{t("What stays in this browser")}</h2>
          <p>{t("The tour you are working on and the tours you had open before, with their pictures, so that a closed tab costs you nothing. Also your language and whether you like it light or dark.")}</p>
          <p>{t("You decide about it: in the editor, the word “Saved” beside the title switches the keeping off. Whoever uses this browser profile can open what is kept, so clear it on a shared computer.")}</p>
          <Clear />
        </section>
        <section>
          <h2>{t("What goes out")}</h2>
          <p>{t("Nothing you add or write. The page itself is delivered by a web host, which sees your IP address and the addresses of the pages you open, as every web host does. There are no cookies, no counters and no advertising.")}</p>
          <p>{t("“Send to…” opens another Loadout app in a new tab and hands it your file inside the browser. It does not pass over a network.")}</p>
        </section>
        <section>
          <h2>{t("What is in the files you share")}</h2>
          <p>{t("A finished tour contains your pictures with the covers painted in, and your signs. It does not contain your notes, and it reports nothing back, neither to you nor to us.")}</p>
          <p>{t("A project file contains the original pictures without covers, and your notes. Give it only to people who may see them.")}</p>
        </section>
      </div>
    </div>
  );
}
