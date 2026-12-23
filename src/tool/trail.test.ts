import { expect, it } from "vitest";
import { demo, generate, validate, removeScreen } from "./trail";
it("keeps links usable when deleting a target", () => {
  const t = removeScreen(demo(), "1");
  expect(validate(t).screens[1].spots[0].target).toBe("");
});
it("rejects invalid projects and broken links", () => {
  const t = demo();
  t.screens[1].spots[0].target = "0";
  expect(() => validate(t)).toThrow();
  t.screens[1].src = "https://external.invalid/";
  expect(() => validate(t)).toThrow();
});
it("escapes HTML in titles and JavaScript data", () => {
  const t = demo();
  t.title = t.screens[0].title = "</script><b>hello</b>";
  expect(generate(t)).not.toContain(t.title);
});
