// A tour that goes from the classic design to the new one and back. Runs with both designs behind the real web server.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { listen, open, stored } from "./both/steps";
import { png } from "./samples";

type Colour = [number, number, number, number];
/** A picture that is easy to tell from another one: a coloured door in a pale wall. */
const door = (name: string, colour: Colour) => png(640, 400, (x, y) => (x > 60 && x < 260 && y > 50 ? colour : [246, 240, 226, 255]), name);
/** What the classic design has saved, letter by letter. */
const draft = async (page: Page) => (await stored(page))["database demotrail projects"];
/** Ticks the box that makes the classic design remember its tour. At first it is off. */
const remember = async (page: Page) => {
  await page.getByLabel("Remember draft on this device").check();
  await expect(page.getByText("Draft saved")).toBeVisible();
};
const offer = (page: Page) => page.getByText("You also changed this in the classic design.");
const says = (page: Page, word: string) => expect(page.locator(".safe")).toContainText(word);
const shoot = (page: Page, name: string) => page.screenshot({ path: `../.shots/classic-${name}.jpg`, type: "jpeg", quality: 82 });

test("a tour goes on in the other design, and each design keeps its own", async ({ page }) => {
  const faults = listen(page);
  const name = page.getByLabel("Tour title");
  const title = page.getByLabel("Title", { exact: true });

  // Made in the classic design: two pictures, words and a marker.
  await open(page, "/editor/", "classic");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Add screens" }).click()]);
  await chooser.setFiles([door("red door.png", [214, 40, 40, 255]), door("blue door.png", [28, 74, 196, 255])]);
  await expect(page.locator(".dt-list img")).toHaveCount(2);
  await name.fill("The greenhouse");
  await page.getByLabel("Step title").fill("Open the door");
  await page.getByLabel("Caption").fill("It sticks a little.");
  await page.locator(".dt-board").click({ position: { x: 120, y: 90 } });
  await page.getByLabel("Tooltip").fill("Pull here");
  await remember(page);
  await shoot(page, "1-made");
  const first = await draft(page);
  const [there] = JSON.parse(first);
  expect(there.screens).toHaveLength(2);
  expect(there.screens[0].spots).toHaveLength(1);

  // In the new design it is there at once, with everything that is in it.
  await open(page, "/editor/", "new");
  await expect(name).toHaveValue("The greenhouse");
  await expect(title).toHaveValue("Open the door");
  await says(page, "Saved");
  await shoot(page, "2-opened");
  await page.locator(".safe").click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save project" }).click()]);
  await page.keyboard.press("Escape");
  expect(JSON.parse(readFileSync(await download.path(), "utf8"))).toMatchObject({ title: there.title, accent: there.accent, frame: there.frame, screens: there.screens });
  // What changes in the first second after opening counts as the work of the page, and is saved without a word.
  await page.waitForTimeout(1200);
  await title.fill("Changed in the new design");
  await says(page, "Saving");
  await says(page, "Saved");
  expect(await draft(page), "the classic design keeps its own").toBe(first);

  // Back in the classic design nothing has changed. Looking at it there makes no news here.
  await open(page, "/editor/", "classic");
  await expect(page.getByText("Draft restored")).toBeVisible();
  await expect(page.getByLabel("Step title")).toHaveValue("Open the door");
  await expect(page.locator(".dt-list img")).toHaveCount(2);
  await page.waitForTimeout(900);
  await open(page, "/editor/", "new");
  await expect(title).toHaveValue("Changed in the new design");
  await page.waitForTimeout(900);
  await expect(offer(page)).toHaveCount(0);

  // Changed there once more: it is offered here, and what is open here goes to the shelf.
  await open(page, "/editor/", "classic");
  await expect(page.getByText("Draft restored")).toBeVisible();
  await page.getByLabel("Caption").fill("Now it opens by itself.");
  await expect(page.getByText("Draft saved")).toBeVisible();
  const second = await draft(page);
  expect(second).not.toBe(first);
  await open(page, "/editor/", "new");
  await expect(title).toHaveValue("Changed in the new design");
  await expect(offer(page)).toBeVisible();
  await shoot(page, "3-offered");
  await page.getByRole("button", { name: "Open that version" }).click();
  await expect(title).toHaveValue("Open the door");
  await expect(page.locator("#stop-note")).toHaveValue("Now it opens by itself.");
  await says(page, "Saving");
  await says(page, "Saved");
  await page.getByRole("button", { name: "Tours" }).click();
  const shelf = page.locator(".shelf").first().locator(".shelf-open");
  await expect(shelf).toHaveCount(1);
  await shoot(page, "4-shelf");
  await shelf.click();
  await expect(title).toHaveValue("Changed in the new design");

  // It was offered once, and nothing came twice.
  await page.reload();
  await expect(title).toHaveValue("Changed in the new design");
  await page.waitForTimeout(900);
  await expect(offer(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Tours" }).click();
  await expect(shelf).toHaveCount(1);
  expect(await draft(page)).toBe(second);
  expect(faults).toEqual([]);
});

test("only the button that promises it deletes the tour of the classic design", async ({ page }) => {
  const faults = listen(page);
  const asked: string[] = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    void dialog.accept();
  });
  const name = page.getByLabel("Tour title");
  // The sample of the classic design, with its drawn pictures and another name.
  await open(page, "/editor/", "classic");
  await name.fill("A walk in the woods");
  await remember(page);
  const first = await draft(page);

  // Whoever does not want this design to keep anything loses nothing in the other one.
  await open(page, "/editor/", "new");
  await expect(name).toHaveValue("A walk in the woods");
  await says(page, "Saved");
  await page.locator(".safe").click();
  await page.getByRole("switch", { name: "Keep my tours on this device" }).click();
  await page.getByRole("button", { name: "Delete and stop keeping" }).click();
  await says(page, "Not saved");
  await page.keyboard.press("Escape");
  expect(await draft(page)).toBe(first);
  // From now on it opens on every visit, and nobody is asked before leaving as long as it is not changed here.
  await page.reload();
  await expect(name).toHaveValue("A walk in the woods");
  await says(page, "Not saved");
  asked.length = 0;
  // The browser asks only on a page that somebody has pressed something on.
  const stops = page.locator(".strip li button");
  await stops.nth(1).click();
  await page.reload();
  await expect(name).toHaveValue("A walk in the woods");
  expect(asked).toEqual([]);
  await name.fill("A walk by the sea");
  await stops.nth(1).click();
  await page.reload();
  await expect(name).toHaveValue("A walk in the woods");
  expect(asked).toEqual(["beforeunload"]);

  await page.goto("/privacy/");
  await expect(page.getByText("1 tour is saved on this device.")).toBeVisible();
  await page.getByRole("button", { name: "Clear saved work" }).click();
  await page.getByRole("button", { name: "Yes, delete them for good" }).click();
  await expect(page.getByText("No tour is saved on this device.")).toBeVisible();
  expect(await draft(page)).toBeUndefined();
  await open(page, "/editor/", "classic");
  await expect(name).toHaveValue("Roam · A weekend outdoors");
  await expect(page.getByLabel("Remember draft on this device")).not.toBeChecked();
  expect(faults).toEqual([]);
});
