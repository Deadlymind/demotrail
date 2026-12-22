"use client";
import { t } from "@/i18n";
import { useLocale } from "@/use-locale";

type Entry = { id: string; ask: string; say: string[] };

export function Faq() {
  useLocale();
  const groups: { title: string; list: Entry[] }[] = [
    {
      title: t("Making a tour"),
      list: [
        { id: "pictures", ask: t("Which pictures can I use?"), say: [t("PNG, JPG, WebP, AVIF, GIF and BMP, up to 16 MB each and up to 50 in one tour. Very large pictures are made smaller, to at most 2400 pixels across. A GIF becomes a still picture. A page captured from top to bottom works too: the tour moves along it from marker to marker.")] },
        { id: "fork", ask: t("Can people choose their own way?"), say: [t("Yes. Put several markers on one picture, give each of them words, and choose where they lead: to any stop, to the end, or to a web address. The map in the editor shows all ways through the tour.")] },
        { id: "phone", ask: t("Does it work on a phone?"), say: [t("Tours do, and so does the editor. On a narrow screen the picture moves close to the marker and the sign stands below it. With a mouse you place markers faster.")] },
        { id: "languages", ask: t("Which language does my tour speak?"), say: [t("Your signs say what you write. The buttons around them take the language this page is set to when you download, in 20 languages, also from right to left.")] },
      ],
    },
    {
      title: t("Sharing it"),
      list: [
        { id: "file", ask: t("What is in the HTML file?"), say: [t("Your pictures with their covers painted in, your signs, and a small player. The file loads nothing from the internet, counts nobody, and carries a rule that forbids it to do either.")] },
        { id: "host", ask: t("Where do I put it?"), say: [t("Anywhere files can be: your own web space, an intranet, an attachment, a USB stick. To show it inside another page, copy the embed code from the download window.")] },
        { id: "video", ask: t("Which browsers make videos?"), say: [t("Newer versions of Chrome, Edge, Firefox and Safari have a video encoder built in. The editor asks your browser and offers MP4, WebM or both, whichever it can do. The film follows the main way through the tour and has no sound.")] },
        { id: "change", ask: t("Can I change a tour after sharing it?"), say: [t("Change it in the editor, download it again and replace the file at its address. Pages that embed it show the new one. Keep the project file, because the HTML file cannot be opened for editing.")] },
      ],
    },
    {
      title: t("Your pictures and you"),
      list: [
        { id: "files", ask: t("Where are my files processed?"), say: [t("In this browser tab. There is no server that receives them, and the app works without a connection once it has been opened.")] },
        { id: "covers", ask: t("Can anybody take a cover off?"), say: [t("Not in the HTML file, the video, the picture or the embed code: there the cover has replaced what was below it. Your project file is different. It contains the original pictures so that you can move covers later, so treat it like the screenshots themselves."), t("Use the bar for passwords, numbers and addresses. Blur and pixels leave a trace of the colours, and short numbers can sometimes be guessed from it.")] },
        { id: "photos", ask: t("Do photos give away where they were taken?"), say: [t("No. Pictures are redrawn when you add them, and place, time and camera stay behind.")] },
        { id: "price", ask: t("What does it cost?"), say: [t("Nothing. There is no account and no mark on your tour, and the source is open.")] },
      ],
    },
  ];
  return (
    <div className="page words faq">
      <header>
        <h1>{t("Questions on the way")}</h1>
      </header>
      <div className="faq-body">
        <nav aria-label={t("Questions")}>
          {groups.map(({ title, list }) => (
            <div key={title}>
              <h2>{title}</h2>
              <ul>
                {list.map(({ id, ask }) => (
                  <li key={id}>
                    <a href={`#${id}`}>{ask}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="answers">
          {groups.flatMap(({ list }) =>
            list.map(({ id, ask, say }) => (
              <section key={id} id={id} aria-labelledby={`${id}-ask`}>
                <h3 id={`${id}-ask`}>{ask}</h3>
                {say.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </section>
            )),
          )}
        </div>
      </div>
    </div>
  );
}
