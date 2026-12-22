![The DemoTrail editor with a sample tour: a screenshot with a yellow marker and a blue sign, the line of stops below it](.github/screenshot.jpg)

# DemoTrail

Turn screenshots into a tour people can follow. Put yellow markers on your pictures, say where each one leads, and get one HTML file, an embed code or a video.

[Open DemoTrail](https://demotrail.deadlymind.com) or look at [the other free tools](https://deadlymind.com/en/loadout).

## What it does

- **Tours that fork.** Several markers on one picture are a choice. The route map shows every way through the tour, draws new roads by dragging, and finds stops nobody gets to and ways that never reach an end.
- **A pointer that leads.** It travels from marker to marker while the picture comes closer. On a phone the picture moves close to the marker and the sign stands below it.
- **Covers for private parts.** A bar, blur or pixels over names, numbers and keys. The cover is painted into the picture before anything is exported, so there is nothing left to uncover.
- **Eight themes, four kinds of signs, your own colours.** From motorway to museum card, with a browser or phone frame.
- **Exports.** One HTML file that loads nothing from the internet, an embed code in the size you choose, MP4 or WebM made in the browser, a single stop as PNG, and a project file.
- **Presenting.** Notes for every stop beside the tour or in a second window, with a clock. A clicker for slides works.
- **Nothing lost.** Every tour stays on the device in an entry of its own until you delete it, also when you work in two tabs. Undo, redo, and a key for almost everything (press `?`).

The interface speaks 20 languages, also from right to left, and so do the buttons of the tours it makes.

## How it is built

A static Next.js site without a server. The interesting parts have no framework in them:

| Folder | What is in it |
| --- | --- |
| `src/engine` | The tour itself: `trail.ts` (the data and every change to it), `ways.ts` (where markers lead, what is out of reach), `repair.ts` (puts it right), `stage.ts` (camera, pointer, shape and place of the signs), `player.ts` (the player), `map.ts` (the route map) |
| `src/engine/page.ts` | Writes the HTML file. The player and its geometry are self-contained functions, and their source text goes into every tour, so the editor, the home page and the file run the same code |
| `src/engine/film.ts`, `video.ts`, `mp4.ts`, `webm.ts` | Draws the film on a canvas, encodes it with WebCodecs and writes the file |
| `src/workspace` | The editor |
| `src/samples` | Two made-up apps, drawn in code |
| `src/kit` | Undo, drafts, shortcuts and file handling shared with the other tools |

## Working on it

Use Node.js 26 and npm 11 or newer.

```sh
npm ci
npm run dev      # http://localhost:3000
npm run check    # lint, types, unit tests and the static build
npm run e2e      # the built site in a browser
```

`npm run build` writes the site to `out/`. Serve that folder at the root of a domain. A push to `main` checks the project and publishes it.

## Privacy

Pictures are read, covered, packed and filmed in the browser. There is no upload, no account and no analytics. Current work is kept in the browser's storage and can be cleared on the privacy page. Exported tours carry a content security policy that forbids them to load or send anything.
