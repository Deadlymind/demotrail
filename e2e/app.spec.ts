// What people do with DemoTrail, from the first look to the finished file.
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { type Download, expect, type Locator, type Page, test } from "@playwright/test";
import { png } from "./samples";
import { overflow, settle, shoot, sizes, watch } from "./site";

const markers = ".edit-stage .dt-mark";
const open = async (page: Page, address = "/editor/") => {
  await page.goto(address);
  await expect(page.locator(".edit-stage[data-ready]")).toBeVisible();
  await settle(page);
};
const read = async (download: Download) => readFileSync(await download.path());
const saved = async (page: Page, act: () => Promise<void>) => {
  const [download] = await Promise.all([page.waitForEvent("download"), act()]);
  return { name: download.suggestedFilename(), bytes: await read(download) };
};
const middle = async (target: Locator) => {
  let box = await target.boundingBox();
  // An element that is being drawn anew has no place for a moment.
  for (let tries = 0; !box && tries < 20; tries += 1) {
    await target.page().waitForTimeout(50);
    box = await target.boundingBox();
  }
  if (!box) throw new Error("not on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** The switches of a row lie as a clear layer over what people see, so they are asked for by their role. */
const turn = (page: Page, name: string | RegExp) => page.getByRole("radio", { name }).click();
/** Red on the left, blue on the right, with a green field in the middle that nobody should see. */
const secret = (name: string) => png(800, 500, (x, y) => (x > 320 && x < 480 && y > 200 && y < 300 ? [0, 255, 0, 255] : x < 400 ? [220, 30, 30, 255] : [30, 60, 220, 255]), name);
const exported = async (page: Page) => {
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const button = page.getByRole("button", { name: "Download the file" });
  await expect(button).toBeEnabled();
  const file = await saved(page, () => button.click());
  await page.keyboard.press("Escape");
  return { ...file, text: file.bytes.toString("utf8") };
};
/** Opens an exported tour the way its reader does: as a file, with no site around it. */
const visit = async (page: Page, text: string) => {
  const reader = await page.context().newPage();
  const problems = watch(reader);
  const asked: string[] = [];
  reader.on("request", (request) => /^https?:/.test(request.url()) && asked.push(request.url()));
  await reader.route("https://reader.example/**", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: text }));
  await reader.goto("https://reader.example/tour.html");
  await reader.waitForTimeout(1300);
  return { reader, problems, asked };
};

test("a sample is there at once, and what is changed can be undone", async ({ page }) => {
  const problems = watch(page);
  await open(page);
  const title = page.getByLabel("Title", { exact: true });
  await expect(title).toHaveValue("Follow the marker");
  await title.fill("Water the basil");
  await expect(page.locator(".edit-stage .dt-title").first()).toHaveText("Water the basil");
  await expect(page.locator(".strip [aria-current]")).toContainText("Water the basil");
  await page.keyboard.press("Escape");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(title).toHaveValue("Follow the marker");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(title).toHaveValue("Water the basil");
  expect(problems).toEqual([]);
});

test("markers are put up, moved, led somewhere and removed", async ({ page }) => {
  await open(page);
  await expect(page.locator(markers)).toHaveCount(1);
  const glass = await page.locator(".edit-stage .dt-glass").boundingBox();
  if (!glass) throw new Error("no picture");
  // A click puts one up right there.
  await page.mouse.click(glass.x + glass.width * 0.12, glass.y + glass.height * 0.2);
  await expect(page.locator(markers)).toHaveCount(2);
  const second = page.locator(markers).nth(1);
  const start = await middle(second);
  expect(start.x).toBeCloseTo(glass.x + glass.width * 0.12, -1);
  // Dragging moves it as far as the pointer goes, in one step to undo.
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Math.round((await middle(page.locator(markers).nth(1))).x - start.x)).toBe(60);
  await shoot(page, "app-two-markers");
  // It leads to a stop of its own, and "Go there" follows it.
  const leads = page.getByRole("combobox", { name: /^Leads to/ });
  await leads.selectOption({ label: "4. Cover what is private" });
  await page.getByRole("button", { name: "Go there" }).click();
  await expect(page.locator(".strip [aria-current]")).toContainText("Cover what is private");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await page.keyboard.press("PageUp");
  await expect(page.locator(".strip [aria-current]")).toContainText("Follow the marker");
  // Web addresses are checked before they are taken.
  await page.getByRole("button", { name: /Marker 2/ }).last().click();
  await leads.selectOption("web");
  const address = page.getByRole("textbox", { name: /^Address/ });
  await address.fill("not an address");
  await expect(page.getByText("Type a full address")).toBeVisible();
  await address.fill("example.com/help");
  await expect(page.getByText("It opens in a new tab")).toBeVisible();
  await address.blur();
  await page.keyboard.press("Delete");
  await expect(page.locator(markers)).toHaveCount(1);
});

test("the whole tour travels in one file that needs nothing else", async ({ page }) => {
  await open(page);
  const { name, text } = await exported(page);
  expect(name).toBe("Follow the signs.html");
  expect(text).toMatch(/^<!doctype html>/);
  // The notes for the presenter and the number under the cover stay at home.
  expect(text).not.toContain("Wait until somebody asks");
  const { reader, problems, asked } = await visit(page, text);
  await expect(reader.getByRole("heading", { level: 1 })).toHaveText("Follow the signs");
  await shoot(reader, "app-exported");
  await expect(reader.locator(".dt-count")).toHaveText("1 of 5");
  await reader.locator(".dt-mark").click();
  await expect(reader.locator(".dt-title").first()).toHaveText("The pointer leads");
  await reader.keyboard.press("ArrowRight");
  await expect(reader.locator(".dt-count")).toHaveText("3 of 5");
  await reader.keyboard.press("ArrowLeft");
  await expect(reader.locator(".dt-count")).toHaveText("2 of 5");
  await reader.getByRole("button", { name: "Play by itself" }).click();
  await expect(reader.locator(".dt-count")).toHaveText("3 of 5", { timeout: 15_000 });
  await reader.getByRole("button", { name: "Pause" }).click();
  await reader.setViewportSize(sizes.phone);
  await reader.waitForTimeout(400);
  await shoot(reader, "app-exported-phone");
  // The last stop has no marker, so its sign is a caption.
  await reader.setViewportSize(sizes.desktop);
  await reader.keyboard.press("ArrowRight");
  await reader.keyboard.press("ArrowRight");
  await expect(reader.locator(".dt-count")).toHaveText("5 of 5");
  await reader.waitForTimeout(1300);
  await shoot(reader, "app-exported-end");
  expect(asked).toEqual(["https://reader.example/tour.html"]);
  expect(problems.filter((problem) => !problem.includes("favicon"))).toEqual([]);
});

test("what is covered is not in the file", async ({ page }) => {
  await open(page);
  await page.locator("input[type=file]").setInputFiles([secret("2 second.png"), secret("10 third.png"), secret("1 first.png")]);
  // The first own pictures take the place of the sample, in the order of their names.
  await expect(page.locator(".strip li")).toHaveCount(4);
  await expect(page.locator(".strip-name").first()).toHaveText("first");
  await expect(page.locator(".strip-name").nth(2)).toHaveText("third");
  await turn(page, "Covers");
  const picture = page.locator(".cover-picture");
  const box = await picture.boundingBox();
  if (!box) throw new Error("no picture");
  const at = (x: number, y: number) => [box.x + (box.width * x) / 800, box.y + (box.height * y) / 500] as const;
  await page.mouse.move(...at(300, 180));
  await page.mouse.down();
  await page.mouse.move(...at(500, 320), { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".cover")).toHaveCount(1);
  await shoot(page, "app-covers");
  await page.getByRole("button", { name: "Put it on every stop" }).click();
  const original = await page.locator(".cover-picture > img").getAttribute("src");
  const { text } = await exported(page);
  expect(original?.length).toBeGreaterThan(100);
  expect(text).not.toContain(original);
  const { reader } = await visit(page, text);
  const colours = await reader.evaluate(async () => {
    const list: string[] = [];
    const source = document.querySelector("script")?.textContent ?? "";
    for (const src of new Set(source.match(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g))) {
      const image = new Image();
      image.src = src;
      await image.decode();
      const board = document.createElement("canvas");
      board.width = image.naturalWidth;
      board.height = image.naturalHeight;
      const pen = board.getContext("2d");
      pen?.drawImage(image, 0, 0);
      const data = pen?.getImageData(0, 0, board.width, board.height).data ?? [];
      let green = 0;
      for (let index = 0; index < data.length; index += 4) if (data[index + 1] > 150 && data[index] < 100) green += 1;
      const [r, g, b] = [...(pen?.getImageData(400, 250, 1, 1).data ?? [])];
      list.push(`${board.width}x${board.height} green ${green} middle ${r < 25 && g < 45 && b < 80 ? "covered" : [r, g, b].join()}`);
    }
    return list;
  });
  expect(colours.length).toBeGreaterThan(0);
  for (const colour of colours) expect(colour).toBe("800x500 green 0 middle covered");
});

test("the map shows forks and puts right what is broken", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("button", { name: /The plant clinic/ }).click();
  await turn(page, /^Map/);
  const map = page.locator(".map-view");
  const report = page.locator(".map-report");
  const faults = report.locator("li:not([data-kind=bare])");
  await expect(map.locator(".map-stop")).toHaveCount(9);
  await expect(report).toContainText("ways lead to an end");
  await expect(faults).toHaveCount(0);
  // The whole map can be seen at once, without the line of stops below it.
  await expect(page.locator(".strip")).toBeHidden();
  for (const stop of await map.locator(".map-stop").all()) await expect(stop).toBeInViewport({ ratio: 1 });
  await shoot(page, "app-map");
  // Without its marker, a branch is cut off. The map says so and offers the way back.
  await map.getByRole("button", { name: /Reception/ }).first().click();
  await page.getByRole("button", { name: /Marker 2/ }).last().click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(faults).toHaveCount(1);
  await expect(faults).toContainText("Nobody gets to");
  await shoot(page, "app-map-broken");
  await faults.getByRole("button", { name: /^Lead there from/ }).click();
  await expect(faults).toHaveCount(0);
  await expect(page.locator(".map-stop[data-lost]")).toHaveCount(0);
  // Without the first stop every road is torn. Each click puts one of them right.
  await turn(page, "Markers");
  await page.locator(".strip li button").first().click();
  await page.locator(".stop-tools").getByRole("button", { name: "Delete" }).click();
  await turn(page, /^Map/);
  await expect(faults.first()).toBeVisible();
  await shoot(page, "app-map-torn");
  let left = await faults.count();
  while (left > 0) {
    await faults.first().getByRole("button").click();
    await expect.poll(() => faults.count(), "each click shortens the list").toBeLessThan(left);
    left = await faults.count();
  }
  await expect(page.locator(".map-stop[data-lost]")).toHaveCount(0);
  await expect(report.locator("p[data-good]")).toBeVisible();
});

test("a road is drawn on the map by pulling it to another stop", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("button", { name: /The plant clinic/ }).click();
  await turn(page, /^Map/);
  const knobs = page.locator(".map-knob");
  await expect(page.locator(".map-stop")).toHaveCount(9);
  await settle(page);
  const [roads, pins] = [await knobs.count(), await page.locator(".pins li").count()];
  const handle = await middle(page.locator(".map-handle"));
  const last = await middle(page.locator('[data-stop="8"] .map-plate'));
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move((handle.x + last.x) / 2, last.y + 90, { steps: 5 });
  await page.mouse.move(last.x, last.y, { steps: 5 });
  await expect(page.locator('[data-stop="8"][data-over]')).toBeVisible();
  await shoot(page, "app-map-pull");
  await page.mouse.up();
  await expect(knobs).toHaveCount(roads + 1);
  await expect(page.locator(".pins li")).toHaveCount(pins + 1);
  await expect(page.locator(".pins li[data-open]")).toContainText("All better");
  await expect(page.locator('.map-lines [data-state="chosen"]')).toHaveCount(1);
  // Let go over nothing, and nothing happens.
  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  await page.mouse.move(handle.x + 40, handle.y + 60, { steps: 4 });
  await page.mouse.up();
  await expect(knobs).toHaveCount(roads + 1);
  // A line belongs to a marker: clicking it opens that one.
  await page.getByRole("button", { name: "Road from Yellow leaves to Too much water" }).click();
  await expect(page.locator(".strip [aria-current]")).toContainText("Yellow leaves");
  await expect(page.locator(".pins li[data-open]")).toHaveCount(1);
  // The arrow keys walk from stop to stop.
  await page.locator('[data-stop="1"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-stop="2"]')).toBeFocused();
  await expect(page.locator(".strip [aria-current]")).toContainText("Too much water");
});

test("closing the tab loses nothing, and forgetting is real", async ({ page }) => {
  await open(page);
  await page.getByLabel("Title", { exact: true }).fill("Kept for tomorrow");
  await expect(page.locator(".safe")).toContainText("Saved");
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Kept for tomorrow");
  // The sample opens beside the draft, which waits on the shelf.
  await open(page, "/editor/?sample");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Follow the marker");
  await page.getByRole("button", { name: "Tours" }).click();
  await expect(page.getByRole("heading", { name: "On this device" })).toBeVisible();
  await shoot(page, "app-tours");
  await page.locator(".shelf").first().getByRole("button", { name: /Follow the signs/ }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Kept for tomorrow");
  // One click does not delete anything: it asks, and says how much would go.
  const keeps = page.getByRole("switch", { name: "Keep my tours on this device" });
  await page.locator(".safe").click();
  await keeps.click();
  await expect(page.getByText("This deletes 1 tour from this device for good.")).toBeVisible();
  await shoot(page, "app-stop-keeping");
  await page.getByRole("button", { name: "Go on keeping" }).click();
  await expect(keeps).toBeChecked();
  await expect(page.locator(".safe")).toContainText("Saved");
  await keeps.click();
  await page.getByRole("button", { name: "Delete and stop keeping" }).click();
  await expect(page.locator(".safe")).toContainText("Not saved");
  await expect(page.getByLabel("Title", { exact: true }), "what is on the screen stays").toHaveValue("Kept for tomorrow");
  await page.keyboard.press("Escape");
  // A tour that is not kept makes room for another one only when its owner agrees.
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("button", { name: /The plant clinic/ }).click();
  const question = page.getByRole("dialog", { name: "This tour is not saved" });
  await expect(question).toContainText("Follow the signs");
  await shoot(page, "app-leave");
  const { name } = await saved(page, () => question.getByRole("button", { name: "Save project" }).click());
  expect(name).toBe("Follow the signs.demotrail.json");
  await question.getByRole("button", { name: "Close", exact: true }).first().click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Kept for tomorrow");
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("button", { name: /The plant clinic/ }).click();
  await question.getByRole("button", { name: "Go on without it" }).click();
  await expect(page.getByLabel("Tour title")).toHaveValue("The plant clinic");
  await page.getByLabel("Title", { exact: true }).fill("Never kept");
  page.on("dialog", (dialog) => void dialog.accept());
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Follow the marker");
});

test("two tabs with two tours lose neither of them", async ({ page, context }) => {
  await open(page);
  const nameIn = (tab: Page) => tab.getByLabel("Tour title");
  await nameIn(page).fill("In the first tab");
  await expect(page.locator(".safe")).toContainText("Saved");
  const other = await context.newPage();
  await open(other, "/editor/?sample");
  await nameIn(other).fill("In the second tab");
  await expect(other.locator(".safe")).toContainText("Saved");
  // The first tab goes on, and the second one is closed.
  await page.getByLabel("Title", { exact: true }).fill("Changed afterwards");
  await expect(page.locator(".safe")).toContainText("Saving");
  await expect(page.locator(".safe")).toContainText("Saved");
  await other.close();
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /In the second tab/ }).click();
  await expect(nameIn(page)).toHaveValue("In the second tab");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Follow the marker");
  await page.getByRole("button", { name: "Tours" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /In the first tab/ })).toBeVisible();
  await expect(page.getByRole("dialog").getByRole("button", { name: /In the second tab/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  // The same tour in two tabs is allowed, but nobody does it without knowing.
  const twin = await context.newPage();
  await open(twin);
  await expect(nameIn(twin)).toHaveValue("In the second tab");
  await expect(twin.getByText("This tour is open in another tab too.")).toBeVisible();
  await shoot(twin, "app-twice");
  await twin.getByRole("button", { name: "Work on a copy" }).click();
  await expect(nameIn(twin)).toHaveValue("In the second tab copy");
  await expect(nameIn(page)).toHaveValue("In the second tab");
});

test("a tour that is changed in two tabs at once keeps both versions", async ({ page, context }) => {
  await open(page);
  const nameIn = (tab: Page) => tab.getByLabel("Tour title");
  const keeps = async (tab: Page) => {
    await expect(tab.locator(".safe")).toContainText("Saving");
    await expect(tab.locator(".safe")).toContainText("Saved");
  };
  await nameIn(page).fill("One tour");
  await expect(page.locator(".safe")).toContainText("Saved");
  const twin = await context.newPage();
  await open(twin);
  await expect(nameIn(twin)).toHaveValue("One tour");
  // What changes in the first second after opening counts as the work of the page, not of a person.
  await twin.waitForTimeout(1200);
  await nameIn(twin).fill("Changed in the second tab");
  await keeps(twin);
  await page.getByLabel("Title", { exact: true }).fill("Changed in the first tab");
  await keeps(page);
  await twin.close();
  // The next visit shows the later one and offers the other.
  await open(page);
  await expect(nameIn(page)).toHaveValue("One tour");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Changed in the first tab");
  await page.getByRole("button", { name: "Show the other one" }).click();
  await expect(nameIn(page)).toHaveValue("Changed in the second tab");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Follow the marker");
  await page.getByRole("button", { name: "Switch back" }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Changed in the first tab");
});

test("the last letters before a reload are kept", async ({ page }) => {
  await open(page);
  const note = page.locator("#stop-note");
  await note.fill("First words");
  await expect(page.locator(".safe")).toContainText("Saved");
  await note.press("End");
  await note.pressSequentially(" and three more", { delay: 20 });
  await page.reload();
  await expect(note).toHaveValue("First words and three more");
});

test("a deleted stop comes back, and nothing else is undone instead", async ({ page }) => {
  await open(page);
  const names = page.locator(".strip-name");
  const before = await names.allTextContents();
  const remove = page.locator(".stop-tools").getByRole("button", { name: "Delete" });
  const news = page.getByText("Deleted “Follow the marker”.");
  const back = page.locator(".k-toast").getByRole("button", { name: "Undo" });
  await remove.click();
  await expect(names).toHaveCount(before.length - 1);
  await expect(news).toBeVisible();
  // The message leaves the line of stops free.
  const line = await page.locator(".strip").boundingBox();
  await expect
    .poll(async () => {
      const message = await page.locator(".k-toast").boundingBox();
      return message && message.y + message.height;
    })
    .toBeLessThan(line?.y ?? 0);
  await back.click();
  await expect(names).toHaveText(before);
  // After another change the button would take back that one, so the message is gone.
  await remove.click();
  await expect(news).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill("Something else");
  await expect(news).toBeHidden();
  await expect(back).toHaveCount(0);
  // Undo in the bar still takes back one step after the other.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(names).toHaveText(before);
});

test("colours and numbers are taken as they are typed", async ({ page }) => {
  await open(page);
  await turn(page, "Look");
  const stage = page.locator(".edit-player");
  const accent = () => stage.evaluate((element) => element.style.getPropertyValue("--dt-accent"));
  const colour = page.getByLabel("Colour of the markers", { exact: true });
  const type = async (field: Locator, text: string) => {
    await field.press("ControlOrMeta+a");
    await field.pressSequentially(text, { delay: 30 });
    await expect(field).toHaveValue(text);
  };
  await type(colour, "#0b7a4b");
  await expect.poll(accent).toBe("#0b7a4b");
  // Three digits may still become six, so they count when the field is done.
  await type(colour, "f06");
  await page.waitForTimeout(200);
  expect(await accent()).toBe("#0b7a4b");
  await colour.press("Enter");
  await expect.poll(accent).toBe("#ff0066");
  await expect(colour).toHaveValue("#ff0066");
  // Escape gives up, and what is no colour changes nothing.
  await type(colour, "12345");
  await colour.press("Escape");
  await expect(colour).toHaveValue("#ff0066");
  await type(colour, "blue");
  await colour.blur();
  await expect(colour).toHaveValue("#ff0066");
  expect(await accent()).toBe("#ff0066");
  const dim = page.getByRole("textbox", { name: "Darken everything else" });
  await type(dim, "30");
  await dim.blur();
  await expect(dim).toHaveValue("30");
  await expect(page.getByRole("slider", { name: "Darken everything else" })).toHaveValue("30");
  await type(dim, "500");
  await dim.press("Enter");
  await expect(dim).toHaveValue("80");
});

test("nothing gets lost between the draft, the shelf and slow work", async ({ page }) => {
  await open(page);
  const name = page.getByLabel("Tour title");
  const tours = page.getByRole("button", { name: "Tours" });
  const mine = page.getByRole("dialog").locator("li", { hasText: "Mine" });
  await name.fill("Mine");
  await expect(page.locator(".safe")).toContainText("Saved");
  // Another tour was begun and the tab closed: the last one is open again, and it is listed only while it is not.
  await tours.click();
  await page.getByRole("button", { name: "New tour" }).click();
  await expect(page.getByRole("heading", { name: "Where does your tour begin?" })).toBeVisible();
  await tours.click();
  await expect(mine).toHaveCount(1);
  await open(page);
  await expect(name).toHaveValue("Mine");
  await tours.click();
  await expect(page.getByRole("heading", { name: "On this device" })).toBeVisible();
  await expect(mine).toHaveCount(0);
  await page.keyboard.press("Escape");
  // What is typed while screenshots are being read stays, and so do the screenshots.
  const large = png(2000, 1500, (x, y) => [x % 256, y % 256, 120, 255], "large.png");
  await page.locator("input[type=file]").setInputFiles(Array.from({ length: 6 }, (_, number) => ({ ...large, name: `${number + 1} large.png` })));
  await name.fill("Mine, and longer");
  await expect(page.locator(".strip li")).toHaveCount(12, { timeout: 30_000 });
  await expect(name).toHaveValue("Mine, and longer");
  await tours.click();
  await page.getByRole("button", { name: /The plant clinic/ }).click();
  await expect(name).toHaveValue("The plant clinic");
  await tours.click();
  await expect(mine).toHaveCount(1);
  await expect(mine).toContainText("Mine, and longer");
  await expect(mine).toContainText("11 stops");
  // Deleted for good: it does not come back with the next visit either.
  await mine.getByRole("button", { name: "Delete", exact: true }).click();
  await mine.getByRole("button", { name: "Delete it for good" }).click();
  await expect(mine).toHaveCount(0);
  await open(page);
  await expect(name).toHaveValue("Follow the signs");
  // Neither does a tour that was emptied stop by stop.
  await name.fill("Emptied");
  await expect(page.locator(".safe")).toContainText("Saved");
  for (let left = 5; left > 0; left -= 1) {
    await expect(page.locator(".strip li")).toHaveCount(left + 1);
    await page.locator(".stop-tools").getByRole("button", { name: "Delete" }).click();
  }
  await expect(page.getByRole("heading", { name: "Where does your tour begin?" })).toBeVisible();
  await page.waitForTimeout(300);
  await page.goto("/privacy/");
  await expect(page.getByText("No tour is saved on this device.")).toBeVisible();
});

test("the tour of the classic design opens here as a copy, and stays there as it was", async ({ page }) => {
  const problems = watch(page);
  // classic.spec.ts has the real classic design beside this one. Here its database is written by hand.
  const save = (title: string) =>
    page.evaluate(
      ([title, src]) =>
        new Promise((done, fail) => {
          const request = indexedDB.open("demotrail", 1);
          request.onupgradeneeded = () => request.result.createObjectStore("projects");
          request.onerror = fail;
          request.onsuccess = () => {
            const work = request.result.transaction("projects", "readwrite");
            work.objectStore("projects").put({ title, accent: "#7c5cff", frame: "Browser", screens: [{ id: "1", src, title: "Old stop", note: "", spots: [] }] }, "draft");
            work.oncomplete = done;
            request.result.close();
          };
        }).then(() => undefined),
      [title, `data:image/png;base64,${secret("a").buffer.toString("base64")}`],
    );
  /** The version of that database and all that is in it, or nothing while there is none. */
  const there = () =>
    page.evaluate(async () => {
      if (!(await indexedDB.databases()).some(({ name }) => name === "demotrail")) return "";
      return new Promise<string>((done, fail) => {
        const request = indexedDB.open("demotrail");
        request.onerror = fail;
        request.onsuccess = () => {
          const { version } = request.result;
          const all = request.result.transaction("projects").objectStore("projects").getAll();
          all.onerror = fail;
          all.onsuccess = () => done(`${version} ${JSON.stringify(all.result)}`);
          request.result.close();
        };
      });
    });
  const name = page.getByLabel("Tour title");
  const offer = page.getByText("You also changed this in the classic design.");
  const keeps = async () => {
    await expect(page.locator(".safe")).toContainText("Saving");
    await expect(page.locator(".safe")).toContainText("Saved");
  };

  await open(page);
  await expect(name).toHaveValue("Follow the signs");
  await page.goto("/privacy/");
  await expect(page.getByText("No tour is saved on this device.")).toBeVisible();
  expect(await there(), "a visit does not make the database of the classic design").toBe("");

  await save("From long ago");
  const first = await there();
  await page.reload();
  await expect(page.getByText("1 tour is saved on this device.")).toBeVisible();
  await open(page);
  await expect(name).toHaveValue("From long ago");
  await expect(page.locator(".edit-player")).toHaveAttribute("data-look", "bubble");
  await expect(page.locator(".safe")).toContainText("Saved");
  // What changes in the first second after opening counts as the work of the page, and is saved without a word.
  await page.waitForTimeout(1200);
  await name.fill("Changed here");
  await keeps();
  await open(page);
  await expect(name).toHaveValue("Changed here");
  await page.waitForTimeout(600);
  await expect(offer, "it comes once").toHaveCount(0);
  expect(await there()).toBe(first);

  // Later it is changed there as well.
  await save("Changed there");
  const second = await there();
  await open(page);
  await expect(name).toHaveValue("Changed here");
  await expect(offer).toBeVisible();
  await shoot(page, "app-classic");
  await page.getByRole("button", { name: "Open that version" }).click();
  await expect(name).toHaveValue("Changed there");
  await keeps();
  await page.getByRole("button", { name: "Tours" }).click();
  await expect(page.locator(".shelf").first().getByRole("button", { name: /Changed here/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await open(page);
  await expect(name).toHaveValue("Changed there");
  await page.waitForTimeout(600);
  await expect(offer).toHaveCount(0);
  expect(await there()).toBe(second);

  // One button leaves nothing on this device, in neither design.
  await page.goto("/privacy/");
  await expect(page.getByText("3 tours are saved on this device.")).toBeVisible();
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("button", { name: "Yes, delete them for good" }).click();
  await expect(page.getByText("No tour is saved on this device.")).toBeVisible();
  expect(await there()).toBe("");
  expect(problems).toEqual([]);
});

test("a project file brings everything back", async ({ page }) => {
  await open(page);
  await page.getByLabel("Tour title").fill("Plants & friends");
  // A stop without a title takes the name of its new picture, and no name is too long for the file.
  const title = page.getByLabel("Title", { exact: true });
  await title.fill("");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.locator(".stop-tools").getByRole("button", { name: "Replace" }).click()]);
  await chooser.setFiles(secret(`${"water the basil ".repeat(14)}.png`));
  await expect(title).toHaveValue(/^water the basil/);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await turn(page, /^Project file/);
  const { name, bytes } = await saved(page, () => page.getByRole("button", { name: "Save project" }).click());
  await page.keyboard.press("Escape");
  expect(name).toBe("Plants & friends.demotrail.json");
  await page.getByRole("button", { name: "Tours" }).click();
  await page.getByRole("button", { name: "New tour" }).click();
  await expect(page.getByRole("heading", { name: "Where does your tour begin?" })).toBeVisible();
  await shoot(page, "app-empty");
  await page.locator("input[type=file]").setInputFiles({ name, mimeType: "application/json", buffer: bytes });
  await expect(page.getByLabel("Tour title")).toHaveValue("Plants & friends");
  await expect(page.locator(".strip li")).toHaveCount(6);
  // A broken one says what is wrong and changes nothing.
  await page.locator("input[type=file]").setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") });
  await expect(page.getByText("Could not read this project.")).toBeVisible();
  await expect(page.locator(".strip li")).toHaveCount(6);
});

test("the look changes as a theme or piece by piece", async ({ page }) => {
  await open(page);
  await turn(page, "Look");
  const stage = page.locator(".edit-player");
  await expect(stage).toHaveAttribute("data-look", "signpost");
  await turn(page, "Hiking trail");
  await expect.poll(() => stage.evaluate((element) => element.style.getPropertyValue("--dt-sign"))).toBe("#ffd21f");
  await shoot(page, "app-look");
  await turn(page, "Subtitles");
  await expect(stage).toHaveAttribute("data-look", "subtitles");
  await page.getByLabel("Colour of the markers", { exact: true }).fill("#ff0055");
  await expect.poll(() => stage.evaluate((element) => element.style.getPropertyValue("--dt-accent"))).toBe("#ff0055");
  await shoot(page, "app-look-colours");
  await page.keyboard.press("ControlOrMeta+z");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(stage).toHaveAttribute("data-look", "signpost");
});

test("the tour becomes a video", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await turn(page, /^Video/);
  await expect(page.locator(".reel canvas")).toBeVisible();
  await expect(page.getByText(/\d seconds/)).toBeVisible();
  await turn(page, /1280 × 720/);
  await page.waitForTimeout(600);
  await shoot(page, "app-video");
  await expect(page.getByRole("button", { name: "Make the video" })).toBeInViewport();
  await page.getByRole("button", { name: "Make the video" }).click();
  const video = page.locator(".reel video");
  await expect(video).toBeVisible({ timeout: 90_000 });
  const facts = await video.evaluate(async (element: HTMLVideoElement) => {
    if (element.readyState < 1) await new Promise((done) => element.addEventListener("loadedmetadata", done, { once: true }));
    return { width: element.videoWidth, height: element.videoHeight, seconds: element.duration };
  });
  expect(facts).toMatchObject({ width: 1280, height: 720 });
  expect(facts.seconds).toBeGreaterThan(20);
  await video.evaluate((element: HTMLVideoElement) => {
    element.currentTime = 3;
    return new Promise((done) => element.addEventListener("seeked", done, { once: true }));
  });
  await page.waitForTimeout(300);
  await shoot(page, "app-video-made");
  const { name, bytes } = await saved(page, () => page.getByRole("button", { name: /^Download, / }).click());
  expect(name).toMatch(/^Follow the signs\.(mp4|webm)$/);
  if (name.endsWith("mp4")) expect(bytes.subarray(4, 8).toString()).toBe("ftyp");
  else expect(bytes.subarray(0, 4).toString("hex")).toBe("1a45dfa3");
  expect(bytes.length).toBeGreaterThan(100_000);
});

test("the code for a website, and one stop as a picture", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  // The window and its signs stand still, whatever is chosen.
  const places = new Set<string>();
  for (const format of [/^HTML file/, /^Video/, /^Picture/, /^Project file/, /^Your website/]) {
    await turn(page, format);
    await page.waitForTimeout(250);
    const [frame, sign] = [await page.locator(".export").boundingBox(), await page.locator(".posts label").first().boundingBox()];
    places.add([frame?.y, frame?.height, sign?.y].map((one) => Math.round(one ?? -1)).join());
  }
  expect([...places]).toHaveLength(1);
  await expect(page.getByRole("button", { name: "Copy the code" })).toBeDisabled();
  await page.getByLabel("Address of the HTML file").fill("example.com/tour.html");
  await settle(page);
  await shoot(page, "app-embed");
  await page.getByRole("button", { name: "Copy the code" }).click();
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect(code).toContain('<iframe src="https://example.com/tour.html" title="Follow the signs"');
  expect(code).toContain("max-width:960px");
  // The whole tour in the code: it runs on somebody else's page without any file beside it.
  await turn(page, /^In the code/);
  await page.getByRole("button", { name: "Copy the code" }).click();
  const whole = await page.evaluate(() => navigator.clipboard.readText());
  const blog = await page.context().newPage();
  const problems = watch(blog);
  await blog.route("https://blog.example/**", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: `<!doctype html><html lang="en"><title>A blog</title><body style="max-width:760px;margin:30px auto;font:19px/1.5 Georgia,serif"><h1>How I water my basil</h1><p>Five pictures say more than this page.</p>${whole}<p>That is all.</p></body></html>` }),
  );
  await blog.goto("https://blog.example/");
  const tour = blog.frameLocator("iframe");
  await expect(tour.locator(".dt-title").first()).toHaveText("Follow the marker");
  await blog.waitForTimeout(1300);
  await tour.locator(".dt-mark").first().click();
  await expect(tour.locator(".dt-title").first()).toHaveText("The pointer leads");
  await blog.waitForTimeout(1300);
  await shoot(blog, "app-embed-blog");
  // Left to itself, it goes on after a while.
  await tour.getByRole("button", { name: "Play by itself" }).click();
  await expect(tour.locator(".dt-title").first()).toHaveText("One thing at a time", { timeout: 25_000 });
  expect(problems).toEqual([]);
  await blog.close();
  await turn(page, /^Picture/);
  await expect(page.locator(".reel img")).toBeVisible();
  await page.waitForTimeout(300);
  await shoot(page, "app-picture");
  const { name, bytes } = await saved(page, () => page.getByRole("button", { name: "Download the picture" }).click());
  // What came of it stands beside the button, not behind the window.
  await expect(page.getByRole("dialog").getByRole("status").getByText(/^Saved Follow the signs 1\.png, \d/)).toBeInViewport({ ratio: 1 });
  expect(name).toBe("Follow the signs 1.png");
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  // Another stop, and only its screenshot: the covers are on it all the same.
  await page.locator(".export select").selectOption("3");
  await turn(page, "Only the screenshot");
  const plain = await saved(page, () => page.getByRole("button", { name: "Download the picture" }).click());
  expect(plain.name).toBe("Follow the signs 4.png");
  expect(plain.bytes.readUInt32BE(16) / plain.bytes.readUInt32BE(20)).toBeCloseTo(1.6, 2);
  await page.waitForTimeout(300);
  await shoot(page, "app-picture-plain");
});

test("the notes stay with the presenter", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const theatre = page.getByRole("dialog", { name: "Tour preview" });
  await expect(theatre).toContainText("Wait until somebody asks why the basil hangs its head.");
  await page.waitForTimeout(1200);
  await shoot(page, "app-play");
  await page.keyboard.press("ArrowRight");
  await expect(theatre).toContainText("Click it yourself. The change is worth seeing.");
  const [second] = await Promise.all([page.waitForEvent("popup"), theatre.getByRole("button", { name: "Notes in a second window" }).click()]);
  await expect(second.locator(".notes")).toContainText("Click it yourself.");
  await second.keyboard.press("ArrowRight");
  await expect(second.locator(".notes")).toContainText("One thing at a time");
  await second.waitForTimeout(300);
  await shoot(second, "app-notes");
  await page.keyboard.press("Escape");
  await expect(theatre).toBeHidden();
  await expect.poll(() => second.isClosed()).toBe(true);
});

test("everything on the home page is the real thing", async ({ page }) => {
  test.setTimeout(120_000);
  const problems = watch(page);
  // How solid the large picture is, from its first moment on.
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { solid: seen });
    const look = () => {
      const picture = document.querySelector(".hero .dt-picture:not(.dt-old)");
      if (picture) seen.push(Number(getComputedStyle(picture).opacity));
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/");
  const mark = page.locator(".hero .dt-mark").first();
  await expect(mark).toBeVisible();
  await settle(page, 1200);
  expect(await page.evaluate(() => Math.min(...(window as unknown as { solid: number[] }).solid))).toBe(1);
  // The ring has the same middle as its marker.
  const [ring, disc] = [await middle(mark.locator(".dt-ring")), await middle(mark.locator(".dt-disc"))];
  expect(Math.hypot(ring.x - disc.x, ring.y - disc.y)).toBeLessThan(1.5);
  // Through the tour by its markers, then a marker of one's own.
  for (const title of ["The pointer leads", "One thing at a time", "Cover what is private", "Put up your own"]) {
    await mark.click();
    await expect(page.locator(".hero .dt-title").first()).toHaveText(title);
    await page.waitForTimeout(1200);
  }
  const glass = await page.locator(".hero .dt-glass").boundingBox();
  if (!glass) throw new Error("no picture");
  await page.mouse.click(glass.x + glass.width * 0.3, glass.y + glass.height * 0.4);
  await page.getByLabel("What does your sign say?").fill("Mind the cat");
  await page.waitForTimeout(1200);
  await expect(page.locator(".hero .dt-title").first()).toHaveText("Mind the cat");
  const put = await middle(mark);
  expect(Math.abs(put.x - (glass.x + glass.width * 0.3))).toBeLessThan(4);

  // A closed road, and who gets lost.
  const news = page.locator(".fork-news");
  await expect(news).toContainText("lead from the start to the end");
  await page.getByRole("button", { name: "Close the road from Reception to Spots" }).click();
  await expect(news).toContainText("Nobody gets to see");
  await expect(news).toContainText("Spots");
  await shoot(page, "app-home-fork");
  await page.getByRole("button", { name: "Open all roads" }).click();
  await expect(news).not.toContainText("Nobody gets to see");

  // The cover over the number, as it will be in the file.
  const picture = page.locator(".private-picture img");
  await picture.scrollIntoViewIfNeeded();
  const [box, cover] = [await picture.boundingBox(), await middle(page.locator(".private .cover"))];
  if (!box) throw new Error("no picture");
  await expect(page.locator(".glass")).toContainText("The number is still in it");
  await page.mouse.move(cover.x, cover.y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6575, box.y + box.height * 0.633, { steps: 8 });
  await page.mouse.up();
  await expect(page.locator(".glass")).toContainText("no number");
  await page.getByRole("radio", { name: "Pixels" }).click();
  await page.waitForTimeout(500);
  await shoot(page, "app-home-private");

  // The three boards make a file, a code and a film, with the visitor's marker in them.
  const boards = page.locator(".board");
  await boards.first().scrollIntoViewIfNeeded();
  const file = boards.nth(0).getByRole("button", { name: /^Download, / });
  await expect(file).toBeEnabled({ timeout: 20_000 });
  const { name, bytes } = await saved(page, () => file.click());
  expect(name).toBe("Follow the signs.html");
  expect(bytes.toString("utf8")).toContain("Mind the cat");
  await boards.nth(1).getByRole("button", { name: "Copy the code" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("<iframe");
  await boards.nth(2).getByRole("button", { name: "Make the video" }).click();
  await expect(boards.nth(2).locator("video")).toBeVisible({ timeout: 90_000 });
  const film = await saved(page, () => boards.nth(2).getByRole("button", { name: /^Download, / }).click());
  expect(film.bytes.length).toBeGreaterThan(100_000);
  await page.waitForTimeout(400);
  await shoot(page, "app-home-places");

  // One's own marker leads on, like all the others: into the editor.
  await mark.scrollIntoViewIfNeeded();
  await mark.click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Mind the cat");
  await expect(page.locator(markers)).toHaveCount(1);
  expect(problems).toEqual([]);
});

test("from the home page to the editor with nothing but the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero .dt-mark").first()).toBeVisible();
  await settle(page, 1200);
  for (let stop = 0; stop < 4; stop += 1) await page.keyboard.press("ArrowRight");
  const put = page.getByRole("button", { name: "Put it in the middle" });
  await put.focus();
  await page.keyboard.press("Enter");
  const sign = page.getByLabel("What does your sign say?");
  await sign.focus();
  await page.keyboard.type("Tea is ready");
  await expect(page.locator(".hero .dt-title").first()).toHaveText("Tea is ready");
  await page.waitForTimeout(900);
  await shoot(page, "app-home-own");
  await page.getByRole("link", { name: "Keep it and open the editor" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Tea is ready");
  await expect(page.locator(".strip li")).toHaveCount(6);
  // The marker from the home page is chosen. The arrow keys move it, Delete takes it away.
  const marker = page.locator(markers).first();
  await marker.focus();
  const before = await middle(marker);
  await page.keyboard.press("Shift+ArrowRight");
  await expect.poll(async () => (await middle(page.locator(markers).first())).x).toBeGreaterThan(before.x + 10);
  await expect(page.locator(markers).first()).toBeFocused();
  await page.keyboard.press("Delete");
  await expect(page.locator(markers)).toHaveCount(0);
  await page.locator("body").press("n");
  await expect(page.locator(markers)).toHaveCount(1);
});

/** Nothing that keeps people out, in the state the page is in right now. */
const sound = async (page: Page, state: string) => {
  await page.waitForTimeout(350);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const serious = violations.filter((found) => found.impact === "serious" || found.impact === "critical");
  expect.soft(serious.map((found) => `${found.id}: ${found.nodes.slice(0, 4).map((node) => `${node.target.join(" ")} ${node.any[0]?.message ?? ""}`).join(" | ")}`), state).toEqual([]);
};
for (const colorScheme of ["light", "dark"] as const) {
  test(`every state of the editor is accessible in ${colorScheme}`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme });
    await open(page);
    await page.locator(".pin-head").first().click();
    await sound(page, "a chosen marker");
    await page.getByRole("button", { name: "Cover something" }).click();
    await expect(page.locator(".cover")).toHaveCount(1);
    await sound(page, "a chosen cover");
    await turn(page, /^Map/);
    await sound(page, "the map");
    await turn(page, "Look");
    await sound(page, "the look");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    for (const format of ["HTML file", "Your website", "Video", "Picture", "Project file"]) {
      await turn(page, new RegExp(`^${format}`));
      await sound(page, format);
    }
    await shoot(page, `app-project-${colorScheme}`);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForTimeout(1100);
    await sound(page, "playing");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Tours" }).click();
    await sound(page, "the shelf");
    await page.getByRole("button", { name: "New tour" }).click();
    await sound(page, "nothing yet");
  });
}

test("phone pictures from the home page come in the frame of a phone", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  const shot = (name: string) => png(390, 844, (_, y) => (y < 60 ? [11, 79, 196, 255] : [230, 236, 248, 255]), name);
  await page.locator("input[type=file]").setInputFiles([shot("2 done.png"), shot("1 start.png")]);
  await expect(page.locator(".edit-stage .dt")).toHaveAttribute("data-frame", "Phone");
  await expect(page.locator(".strip-name").first()).toHaveText("start");
});

test("in a narrow window the words of a stop are seen once", async ({ page }) => {
  await page.setViewportSize(sizes.tablet);
  await open(page);
  const [plate, sign] = [page.locator(".sign-plate"), page.locator(".edit-stage .dt-sign")];
  await expect(plate).toBeVisible();
  await expect(sign).toBeHidden();
  const note = await page.locator(".strip-note").boundingBox();
  expect((note?.x ?? 0) + (note?.width ?? 0)).toBeLessThanOrEqual(sizes.tablet.width);
  // The look is judged on the real sign, and so is everything in a wide window.
  await turn(page, "Look");
  await expect(sign).toBeVisible();
  await expect(plate).toHaveCount(0);
  await turn(page, /^Stop/);
  await expect(sign).toBeHidden();
  await page.setViewportSize(sizes.desktop);
  await expect(sign).toBeVisible();
  await expect(plate).toHaveCount(0);
});

test("the long words of other languages push nothing off its place", async ({ page }) => {
  for (const [lang, width] of [["en", 870], ["de", 870], ["de", 1024], ["nl", 1024], ["ru", 1024], ["nl", 360], ["id", 360]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await open(page, `/editor/?lang=${lang}`);
    if (width > 860) {
      const [mark, tabs] = [await page.locator(".bar .safe").boundingBox(), await page.locator(".bar .modes").boundingBox()];
      expect((mark?.x ?? 0) + (mark?.width ?? 0), `the mark beside the title, ${lang} ${width}`).toBeLessThanOrEqual((tabs?.x ?? 0) + 1);
    }
    // In the player each word stands on one line inside its button, or only the signs are shown.
    await page.locator(".bar-out .button").first().click();
    const row = page.locator(".dt-controls:visible");
    await expect(row).toBeVisible();
    await settle(page);
    const wide = await row.evaluate((box) => [box, ...box.children].filter((part) => part.scrollWidth > part.clientWidth + 1).map((part) => part.className));
    expect(wide, `the player, ${lang} ${width}`).toEqual([]);
    expect(await row.locator(".dt-next").evaluate((button) => button.getBoundingClientRect().height)).toBeLessThan(56);
    await page.goto("about:blank");
  }
});

test("the sizes between and below the usual ones hold", async ({ page }) => {
  for (const [name, size] of Object.entries({ small: { width: 360, height: 640 }, between: { width: 1024, height: 768 } })) {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.locator(".hero .dt-mark").first()).toBeVisible();
    await settle(page, 1200);
    expect(await overflow(page)).toEqual([]);
    await shoot(page, `app-${name}-home`);
    await open(page);
    await shoot(page, `app-${name}-signs`);
    await page.getByRole("button", { name: "Tours" }).click();
    await page.getByRole("button", { name: /The plant clinic/ }).first().click();
    await expect(page.getByLabel("Tour title")).toHaveValue("The plant clinic");
    await settle(page, 600);
    expect(await overflow(page)).toEqual([]);
    // An upright picture has the height of its stage, and its sign finds room beside it or below.
    const [frame, stage] = [await page.locator(".edit-stage .dt-window").boundingBox(), await page.locator(".edit-stage").boundingBox()];
    expect((frame?.height ?? 0) / (stage?.height ?? 1)).toBeGreaterThan(0.8);
    await shoot(page, `app-${name}-editor`);
    await turn(page, /^Map/);
    await expect(page.locator(".map-stop")).toHaveCount(9);
    await shoot(page, `app-${name}-map`);
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shoot(page, `app-${name}-download`);
  }
});

test("on a phone the header holds the name, language, theme, menu and Loadout", async ({ page }) => {
  for (const width of [320, 360, 390, 640]) {
    await page.setViewportSize({ width, height: 700 });
    for (const lang of ["en", "ar"]) {
      await page.goto(`/faq/?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await settle(page);
      const parts = await page.locator(".top").evaluate((top) =>
        [".home-link", ".ld-lang:not(.ld-design)", ".round:not(.menu-button)", ".menu-button", ".k-loadout"].map((part) => {
          const { left, right, width, height } = (top.querySelector(part) as Element).getBoundingClientRect();
          return { left, right, least: Math.min(width, height) };
        }),
      );
      const row = lang === "ar" ? parts.reverse() : parts;
      for (const [at, { left, right, least }] of row.entries()) {
        expect(least, `${lang} ${width} px, part ${at + 1}`).toBeGreaterThanOrEqual(44);
        expect(left).toBeGreaterThanOrEqual(at ? row[at - 1].right - 0.5 : 0);
        expect(right).toBeLessThanOrEqual(width);
      }
      // The name is not squeezed either.
      expect(await page.locator(".home-link").evaluate((link) => link.scrollWidth - link.clientWidth)).toBeLessThanOrEqual(1);
      if (width === 360) {
        expect(await overflow(page)).toEqual([]);
        await page.locator(".menu-button").click();
        const links = page.locator(".menu li a");
        await expect(links).toHaveCount(4);
        // Below the pages stands the way to the classic design, which has no room in the header.
        for (const link of [...(await links.all()), page.locator(".menu [data-design]")]) expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
        await expect(links.last()).toHaveAttribute("aria-current", "page");
        await settle(page, 300);
        await shoot(page, `app-small-menu-${lang}`);
        await links.nth(2).click();
        await expect(page).toHaveURL(/\/guide\//);
      }
    }
  }
});

test("the map follows the chosen stop, also from right to left", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  /** How far the chosen stop sticks out of the map, and how far it is above or below its middle. */
  const off = () =>
    page.evaluate(() => {
      const [box, stop] = [".map", ".map-stop[aria-pressed=true]"].map((part) => document.querySelector(part)?.getBoundingClientRect());
      if (!box || !stop) throw new Error("no map");
      return { out: Math.max(box.left - stop.left, stop.right - box.right, box.top - stop.top, stop.bottom - box.bottom), middle: Math.abs(stop.top + stop.bottom - box.top - box.bottom) / 2 };
    });
  for (const lang of ["en", "ar"]) {
    await open(page, `/editor/?lang=${lang}`);
    await page.locator(".bar-tour > .icon").click();
    await page.locator(".shelf-open").last().click();
    await expect(page.locator(".strip-name[data-user-content]")).toHaveCount(9);
    await page.locator(".modes input").nth(2).click();
    await expect(page.locator(".map-stop")).toHaveCount(9);
    // It begins with the stop that was being worked on, whatever size the map takes.
    await expect.poll(async () => (await off()).middle).toBeLessThan(3);
    await page.locator(".map-stop").first().click();
    for (let at = 1; at < 9; at += 1) {
      await page.keyboard.press("PageDown");
      await expect(page.locator(`.map-stop[data-stop="${at}"]`)).toHaveAttribute("aria-pressed", "true");
      await expect.poll(async () => (await off()).out).toBeLessThanOrEqual(0);
    }
    await shoot(page, `app-small-map-end-${lang}`);
  }
});

test("a broken picture does not hold up the others", async ({ page }) => {
  await open(page);
  const broken = { name: "2 torn.png", mimeType: "image/png", buffer: Buffer.from("this is no picture") };
  const files = page.locator("input[type=file]");
  await files.setInputFiles([secret("10 the end.png"), broken, secret("1 the start.png")]);
  // In the order of their numbers, and the one that is missing is named.
  await expect(page.locator(".strip-name").nth(0)).toHaveText("the start");
  await expect(page.locator(".strip-name").nth(1)).toHaveText("the end");
  await expect(page.locator(".strip li:not(.strip-add) button")).toHaveCount(2);
  await expect(page.getByText(/^Left out 2 torn\.png\./)).toBeVisible();
  await shoot(page, "app-left-out");
  // Something else among them is named as well.
  const mixed = await page.evaluateHandle(
    (bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], "3 later.png", { type: "image/png" }));
      data.items.add(new File(["Do not forget the basil"], "notes.txt", { type: "text/plain" }));
      return data;
    },
    [...secret("3 later.png").buffer],
  );
  await page.locator("body").dispatchEvent("drop", { dataTransfer: mixed });
  await expect(page.locator(".strip-name").nth(2)).toHaveText("3 later");
  await expect(page.getByText("Left out notes.txt. Only pictures and project files fit here.")).toBeVisible();
  // Alone it changes nothing.
  await files.setInputFiles([broken]);
  await expect(page.getByText("Could not open that image.")).toBeVisible();
  await expect(page.locator(".strip-name").nth(1)).toHaveText("the end");
});

test("tall, long and tiny pictures find their place", async ({ page }) => {
  await open(page);
  const lines = (w: number, h: number, name: string) => png(w, h, (x, y) => (y < h * 0.08 ? [11, 79, 196, 255] : (Math.floor(y / 24) + Math.floor(x / 90)) % 3 ? [250, 250, 252, 255] : [190, 205, 230, 255]), name);
  await page.locator("input[type=file]").setInputFiles([lines(390, 844, "1 phone.png"), lines(900, 4200, "2 long page.png"), lines(72, 48, "3 tiny.png"), lines(2600, 400, "4 wide.png")]);
  await expect(page.locator(".strip-name").first()).toHaveText("phone");
  for (const name of ["phone", "long", "tiny", "wide"]) {
    await page.locator("body").press("n");
    await page.waitForTimeout(300);
    await expect(page.locator(markers)).toBeInViewport();
    if (name === "long") {
      // A page captured from top to bottom keeps its width and scrolls. As a whole it would be a thread.
      const glass = await page.locator(".edit-stage .dt-glass").boundingBox();
      expect(glass?.width).toBeGreaterThan(600);
      expect(glass?.height).toBeGreaterThan(2800);
      await page.getByRole("slider", { name: "Down" }).fill("60");
      await page.waitForTimeout(300);
      await expect(page.locator(markers)).toBeInViewport();
    }
    await shoot(page, `app-size-${name}`);
    await page.keyboard.press("Escape");
    await page.keyboard.press("PageDown");
  }
  await turn(page, "Covers");
  await page.locator(".strip-name", { hasText: "long page" }).click();
  await page.getByRole("button", { name: "Cover something" }).click();
  await expect(page.locator(".cover")).toBeInViewport();
  expect((await page.locator(".cover").boundingBox())?.height, "as flat as a line of text").toBeLessThan(60);
  // Further down the page, a pull along a line covers that line.
  const pad = await page.locator(".cover-stage").boundingBox();
  if (!pad) throw new Error("no picture");
  await page.mouse.move(pad.x + 160, pad.y + 60);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(400);
  await page.mouse.down();
  await page.mouse.move(pad.x + 400, pad.y + 62, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".cover")).toHaveCount(2);
  const line = await page.locator(".cover").nth(1).boundingBox();
  expect(line?.width).toBeCloseTo(240, -1);
  expect(line?.height).toBeGreaterThan(20);
  expect(line?.height).toBeLessThan(60);
  await shoot(page, "app-size-long-cover");
  // A click beside a chosen cover lets go of it and does not add another one.
  await page.mouse.click(pad.x + 200, pad.y + 200);
  await expect(page.locator(".cover[data-selected]")).toHaveCount(0);
  await expect(page.locator(".cover")).toHaveCount(2);
  // Markers and covers show the same part of the page.
  const part = (stage: string) => page.locator(stage).evaluate((box) => (box.scrollTop + box.clientHeight / 2) / box.scrollHeight);
  const before = await part(".cover-stage");
  await turn(page, "Markers");
  await page.waitForTimeout(400);
  expect(Math.abs((await part(".edit-stage")) - before)).toBeLessThan(0.03);
  await page.locator("body").press("n");
  await expect(page.locator(markers)).toHaveCount(2);
  await page.waitForTimeout(300);
  expect(Math.abs((await part(".edit-stage")) - before), "a new marker is put where one is looking").toBeLessThan(0.03);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(markers)).toHaveCount(1);
  await page.locator(".strip-name", { hasText: "phone" }).click();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(1300);
  await shoot(page, "app-size-play");
  const player = page.getByRole("dialog");
  await player.getByRole("button", { name: "Next" }).click();
  await page.waitForTimeout(1300);
  const seen = await player.locator(".dt-glass").boundingBox();
  expect(seen?.width, "visitors can read a long page").toBeGreaterThan(600);
  await expect(player.locator(".dt-mark")).toBeInViewport();
  await shoot(page, "app-size-play-long");
  await player.getByRole("button", { name: "Show the whole picture" }).click();
  await page.waitForTimeout(200);
  expect((await player.locator(".dt-glass").boundingBox())?.width).toBeLessThan(200);
  await shoot(page, "app-size-play-whole");
  // The film goes the same way: at the second stop it moves along the page.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await turn(page, /^Video/);
  const moment = page.getByRole("slider", { name: "Moment" });
  await expect(moment).toBeEnabled();
  for (const [name, second] of [["change", "6.2"], ["there", "8"]]) {
    await moment.fill(second);
    await page.waitForTimeout(150);
    await shoot(page, `app-size-film-${name}`);
  }
});

test("a stop moves when it is dragged along the line, and only then", async ({ page }) => {
  await open(page);
  const names = page.locator(".strip-name");
  const before = await names.allTextContents();
  const plate = (index: number) => middle(page.locator(".strip li").nth(index).locator(".strip-plate"));
  const [first, third, away] = [await plate(0), await plate(2), await middle(page.locator(".edit-stage"))];
  // Pressed, left and let go somewhere else: nothing sticks to the pointer.
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  await page.mouse.move(away.x, away.y);
  await page.mouse.up();
  await page.mouse.move(third.x, third.y, { steps: 6 });
  await page.mouse.move(first.x, first.y, { steps: 6 });
  await expect(page.locator(".strip [data-dragged]")).toHaveCount(0);
  expect(await names.allTextContents()).toEqual(before);
  await expect(page.locator(markers)).toHaveCount(1);
  await page.mouse.down();
  await page.mouse.move(third.x + 12, third.y, { steps: 8 });
  await expect(page.locator(".strip [data-dragged]")).toHaveCount(1);
  await shoot(page, "app-strip-drag");
  await page.mouse.up();
  await expect(names.nth(2)).toHaveText(before[0]);
  await expect(names.first()).toHaveText(before[1]);
  // The next click counts again.
  await page.locator(".strip li button").nth(3).click();
  await expect(page.locator(".strip [aria-current]")).toContainText(before[3]);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(names.first()).toHaveText(before[0]);
});

test("a long text, twelve choices and forty stops stay usable", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  for (let count = 0; count < 11; count += 1) await page.locator("body").press("n");
  await expect(page.locator(markers)).toHaveCount(12);
  await page.locator("#stop-note").fill("Water the basil, then look at the leaves. ".repeat(30));
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const player = page.getByRole("dialog");
  const staysInside = async () => {
    await page.waitForTimeout(1300);
    const [stage, sign] = [await player.locator(".dt-stage").boundingBox(), await player.locator(".dt-sign").boundingBox()];
    if (!stage || !sign) throw new Error("no sign");
    expect(sign.y).toBeGreaterThanOrEqual(stage.y - 1);
    expect(sign.y + sign.height, "the sign ends above the lower edge").toBeLessThanOrEqual(stage.y + stage.height + 1);
  };
  await staysInside();
  await shoot(page, "app-long-sign");
  await sound(page, "a sign that scrolls");
  await player.getByRole("button", { name: "As on a phone" }).click();
  await staysInside();
  await shoot(page, "app-long-sign-phone");
  // Even the last choice can be reached.
  await player.locator(".dt-direction").last().click();
  await expect(player.locator(".dt-title").first()).toHaveText("The pointer leads");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  await turn(page, /^Video/);
  await expect(page.getByRole("slider", { name: "Moment" })).toBeEnabled();
  await page.waitForTimeout(300);
  await shoot(page, "app-long-sign-film");

  await page.goto("/editor/?new");
  await expect(page.getByRole("button", { name: "Choose screenshots" })).toBeVisible();
  const stop = (number: number) => png(320, 200, (x, y) => (y < 30 ? [11, 79, 196, 255] : (x + y + number * 40) % 160 < 40 ? [255, 196, 0, 255] : [238, 243, 252, 255]), `${number + 1} step ${number + 1}.png`);
  await page.locator("input[type=file]").setInputFiles(Array.from({ length: 40 }, (_, number) => stop(number)));
  await expect(page.locator(".strip li")).toHaveCount(41, { timeout: 20_000 });
  await settle(page);
  await shoot(page, "app-many");
  await turn(page, /^Map/);
  await settle(page);
  await shoot(page, "app-many-map");
  // Equal remarks are one, and in little the whole tour fits, on a phone too.
  await expect(page.locator(".map-report li")).toHaveCount(1);
  await expect(page.locator(".map-report li")).toContainText("39 stops have no marker.");
  await page.getByRole("button", { name: "Fit all" }).click();
  await settle(page);
  await shoot(page, "app-many-map-all");
  const map = page.locator(".map");
  const isWhole = () => map.evaluate((box) => box.scrollWidth <= box.clientWidth + 1 && box.scrollHeight <= box.clientHeight + 1);
  await expect(map.locator(".map-stop")).toHaveCount(40);
  expect(await isWhole()).toBe(true);
  const last = await map.locator('[data-stop="39"]').boundingBox();
  const button = await page.getByRole("button", { name: "Fit all" }).boundingBox();
  expect(last?.height).toBeGreaterThan(23);
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThan(button?.y ?? 0);
  // The arrow keys go on in the next row.
  await map.locator('[data-stop="12"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(map.locator('[data-stop="13"]')).toBeFocused();
  await expect(map.locator('[data-stop="13"]')).toHaveAttribute("aria-pressed", "true");
  const wide = page.viewportSize() ?? sizes.desktop;
  await page.setViewportSize(sizes.phone);
  await settle(page);
  expect(await isWhole()).toBe(true);
  await shoot(page, "app-many-map-phone");
  await page.setViewportSize(wide);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(1300);
  await shoot(page, "app-many-play");
  await player.getByRole("button", { name: "As on a phone" }).click();
  await page.waitForTimeout(500);
  await player.getByRole("button", { name: "step 30", exact: true }).click();
  await expect(player.locator(".dt-count")).toHaveText("30 of 40");
  await page.waitForTimeout(1300);
  await shoot(page, "app-many-phone");
});

test("a sign reads the way its words do", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await open(page, "/editor/?lang=ar");
  // The words come from the names of the files, so no translation ever changes them.
  await page.locator("input[type=file]").setInputFiles([secret("1 Which one is thirsty.png"), secret("2 Done.png")]);
  await expect(page.locator(".strip-name[data-user-content]")).toHaveCount(2);
  for (const [label, x] of [["The red one.", 0.2], ["The blue one.", 0.8]] as const) {
    await settle(page, 600);
    const glass = await page.locator(".edit-stage .dt-glass").boundingBox();
    if (!glass) throw new Error("no picture");
    await page.mouse.click(glass.x + glass.width * x, glass.y + glass.height * 0.4);
    await page.locator("#marker-label").fill(label);
  }
  await page.locator("#stop-note").fill("Look closely. Then choose.");
  const sign = page.locator(".edit-player .dt-body");
  await expect(sign).toHaveAttribute("dir", "ltr");
  await expect(page.locator("#stop-note")).toHaveAttribute("dir", "ltr");
  await expect(page.locator(".panel").getByText("The red one.")).toHaveAttribute("dir", "ltr");
  const choice = sign.locator(".dt-direction").first();
  expect((await middle(choice.locator(".dt-disc"))).x).toBeLessThan((await middle(choice.locator(".dt-disc + span"))).x);
  await settle(page, 600);
  await shoot(page, "app-ar-english");
  await page.locator(".bar-out .main").click();
  await settle(page, 900);
  await shoot(page, "app-ar-english-download");
  await page.keyboard.press("Escape");
  await page.setViewportSize(sizes.phone);
  await page.locator(".tour-name").fill("Ivy");
  await settle(page, 700);
  await expect(page.locator("#sign-note")).toHaveAttribute("dir", "ltr");
  await shoot(page, "app-ar-english-phone");
  // To a new tour and back: in the list, too, the name stands where names begin.
  await page.locator(".bar-tour > .icon").click();
  await page.locator(".tours .button.main").click();
  await expect(page.locator(".tour-name")).toHaveValue("");
  await page.locator(".bar-tour > .icon").click();
  await settle(page, 500);
  await shoot(page, "app-ar-tours");
  await page.locator(".shelf-open").first().click();
  await expect(page.locator(".tour-name")).toHaveValue("Ivy");
  // The other way round: Arabic words on a page in English, although a Latin name comes first.
  await page.setViewportSize(sizes.desktop);
  await open(page, "/editor/?lang=en");
  await expect(page.getByLabel("Tour title")).toHaveValue("Ivy");
  await expect(sign).toHaveAttribute("dir", "ltr");
  await page.locator(".strip li button").nth(1).click();
  await page.locator("#stop-title").fill("Excel");
  await page.locator("#stop-note").fill("افتح الملف ثم احفظه.");
  await expect(sign).toHaveAttribute("dir", "rtl");
  const { text } = await exported(page);
  const { reader, problems, asked } = await visit(page, text);
  await expect(reader.locator(".dt-body")).toHaveAttribute("dir", "ltr");
  await reader.locator(".dt-direction").first().click();
  await expect(reader.locator(".dt-body")).toHaveAttribute("dir", "rtl");
  await reader.waitForTimeout(1300);
  await shoot(reader, "app-exported-arabic");
  expect(problems).toEqual([]);
  expect(asked).toEqual(["https://reader.example/tour.html"]);
});

test("other languages and the end of the road", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await page.goto("/editor/?lang=ar");
  await expect(page.locator(".edit-stage[data-ready]")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await settle(page, 700);
  await shoot(page, "app-ar-editor");
  await page.locator(".modes input").nth(2).click();
  await settle(page);
  await shoot(page, "app-ar-map");
  await page.locator(".bar-out .main").click();
  await settle(page, 600);
  await shoot(page, "app-ar-download");
  await page.goto("/");
  await expect(page.locator(".hero .dt-mark").first()).toBeVisible();
  await settle(page, 1300);
  await shoot(page, "app-ar-home");
  for (const part of ["fork", "private", "places"]) {
    await page.locator(`.${part}`).evaluate((section) => section.scrollIntoView({ block: "center", behavior: "instant" }));
    await page.waitForTimeout(700);
    await shoot(page, `app-ar-${part}`);
  }
  await page.setViewportSize(sizes.phone);
  await page.goto("/editor/?lang=de");
  await expect(page.locator(".edit-stage[data-ready]")).toBeVisible();
  await settle(page, 700);
  await shoot(page, "app-de-phone");
  await page.setViewportSize(sizes.desktop);
  await page.goto("/nowhere/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await settle(page);
  await shoot(page, "app-404");
});

test.describe("before anything has loaded", () => {
  test.use({ javaScriptEnabled: false });
  test("the editor already stands where it will stay", async ({ page }) => {
    await page.setViewportSize(sizes.desktop);
    await page.goto("/editor/");
    const box = async (part: string) => {
      const found = await page.locator(part).boundingBox();
      if (!found) throw new Error(`no ${part}`);
      return found;
    };
    const [panel, strip, stage] = [await box(".panel"), await box(".strip"), await box(".stage")];
    expect(panel.width).toBe(396);
    expect(panel.x + panel.width).toBe(sizes.desktop.width);
    expect(strip.width).toBe(sizes.desktop.width);
    expect(strip.y).toBeGreaterThan(stage.y + stage.height - 1);
    expect(stage.width).toBe(sizes.desktop.width - 396);
    await shoot(page, "app-first-paint");
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: sizes.phone, hasTouch: true, isMobile: true });
  test("the same tour is changed, kept and downloaded", async ({ page }) => {
    const problems = watch(page);
    await open(page);
    await shoot(page, "app-phone");
    // The sign stands right below the picture, and that is where its words are written.
    const title = page.getByLabel("What does your sign say?");
    const plate = page.locator(".sign-plate");
    const under = async () => {
      const [picture, sign] = [await page.locator(".stage").boundingBox(), await title.boundingBox()];
      if (!picture || !sign) throw new Error("no sign");
      return sign.y - picture.y - picture.height;
    };
    await expect(title).toBeInViewport({ ratio: 1 });
    expect(await under()).toBeGreaterThan(0);
    expect(await under()).toBeLessThan(90);
    await title.fill("On the train");
    await page.getByRole("button", { name: "Undo", exact: true }).tap();
    await expect(title).toHaveValue("Follow the marker");
    await page.getByRole("button", { name: "Redo" }).tap();
    await expect(title).toHaveValue("On the train");
    await expect(page.locator(".safe")).toContainText("Saved");
    const glass = await page.locator(".edit-stage .dt-glass").boundingBox();
    if (!glass) throw new Error("no picture");
    await page.touchscreen.tap(glass.x + 60, glass.y + 60);
    await expect(page.locator(markers)).toHaveCount(2);
    await expect(plate.getByRole("button")).toHaveCount(2);
    await expect(title).toBeInViewport({ ratio: 1 });
    await shoot(page, "app-phone-sign");
    await page.getByRole("radio", { name: /^Map/ }).tap();
    await expect(page.locator(".map-stop")).toHaveCount(5);
    await shoot(page, "app-phone-map");
    await page.getByRole("radio", { name: "Look" }).tap();
    await page.waitForTimeout(1300);
    await shoot(page, "app-phone-look");
    expect(await overflow(page)).toEqual([]);
    await page.getByRole("button", { name: "Download", exact: true }).tap();
    await expect(page.getByRole("button", { name: "Download the file" })).toBeEnabled();
    await shoot(page, "app-phone-download");
    const { bytes } = await saved(page, () => page.getByRole("button", { name: "Download the file" }).tap());
    expect(bytes.toString("utf8")).toContain("On the train");
    await page.reload();
    await expect(title).toHaveValue("On the train");
    expect(problems).toEqual([]);
  });
});

