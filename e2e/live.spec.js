import { readdir, readFile } from "node:fs/promises";
import { env } from "node:process";
import { URL } from "node:url";
import { expect, test as base } from "@playwright/test";
import { click, pinSample } from "./helpers.js";

function pagesURL() {
  const url = URL.parse(env.PAGES_URL);

  if (!url || !["http:", "https:"].includes(url.protocol) || url.search || url.hash) {
    throw new Error("Set PAGES_URL to the full HTTP(S) base URL of the tested site.");
  }

  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.href;
}

// Listen before navigating, including for failures that don't prevent React from rendering.
const test = base.extend({
  site: async ({ page }, use) => {
    const baseURL = pagesURL();
    const errors = [];
    const responses = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("requestfailed", request => errors.push(`${request.url()}: ${request.failure().errorText}`));
    page.on("response", response => {
      if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
      responses.push(response);
    });

    const navigation = await page.goto(baseURL);
    expect(navigation.status(), baseURL).toBe(200);
    expect(navigation.url()).toBe(baseURL);
    expect(errors).toEqual([]);
    await use({ page, baseURL, navigation, responses });
    expect(errors).toEqual([]);
  },
});

test("Pages_WhenOpened_ShouldServeTestedBuild", async ({ site }) => {
  const { page, baseURL, navigation, responses } = site;
  // Compare the document the browser received, not React's DOM or a second fetch.
  expect(await navigation.text()).toBe(await readFile("build/index.html", "utf8"));
  await expect(page.getByRole("grid")).toBeVisible();
  const initialFonts = await page.evaluate(async () => {
    const faces = [...await globalThis.document.fonts.ready];
    const used = faces.filter(face => face.status === "loaded").map(face => face.family);
    // The opening screen doesn't use the Latin Extended subset. Check its download too.
    await Promise.all(faces.map(face => face.load()));
    return used;
  });
  expect(initialFonts).toContainEqual(expect.stringContaining("DM Sans Variable"));

  const files = await readdir("build/assets");
  const built = new Map(files.map(file => [`${baseURL}assets/${file}`, `build/assets/${file}`]));

  for (const type of ["script", "stylesheet", "font"]) {
    const loaded = responses.filter(response => response.request().resourceType() === type);
    expect(loaded.length, `No ${type} loaded from ${baseURL}`).toBeGreaterThan(0);

    for (const response of loaded) {
      const url = response.url();
      expect([...built.keys()], `Unexpected ${type}: ${url}`).toContain(url);
      expect(response.status(), url).toBe(200);
      const expected = await readFile(built.get(url));
      expect((await response.body()).equals(expected), `${url} differs from ${built.get(url)}`).toBe(true);
    }
  }
});

test("Visualize_WhenRun_ShouldSolveDetour", async ({ site }) => {
  const { page } = site;
  const empty = col => page.getByRole("gridcell", { name: `Row 1, column ${col}: empty` });
  await click(page, "Clear board");
  await page.getByRole("combobox").selectOption("bfs");
  await empty(2).click();
  await page.getByRole("gridcell", { name: /: start$/ }).dragTo(empty(1));
  await page.getByRole("gridcell", { name: /: finish$/ }).dragTo(empty(3));

  await click(page, "Visualize");
  await expect(page.getByRole("status")).toHaveText("Path found. 8 visited, 4 steps.");
  await expect(page.getByRole("gridcell", { name: /^Row 2, column [1-3]: path$/ })).toHaveCount(3);
  await expect(page.locator(".route polyline")).toHaveAttribute("stroke-dashoffset", "0");
});

test("StepByStep_WhenAdvanced_ShouldUpdateVisit", async ({ site }) => {
  const { page } = site;
  const slider = page.getByRole("slider", { name: "Search step" });
  await click(page, "Step by step");
  await expect(slider).toHaveValue("1");
  await click(page, "Next");
  await expect(slider).toHaveAttribute("aria-valuetext", "Step 2 of 123");
  const current = page.getByRole("gridcell", { name: "Row 4, column 3: current" });
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(page.getByText("Reached from C5", { exact: true })).toBeVisible();
});

test("Compare_WhenRun_ShouldSolveBothSearches", async ({ site }) => {
  const { page } = site;
  await pinSample(page, "Compare");
  await click(page, "Run both");

  for (const [side, visits] of [["Left", 83], ["Right", 124]]) {
    const pane = page.getByRole("region", { name: `${side} search` });
    await expect(pane.getByRole("status")).toHaveText(`Path found. ${visits} visited, 24 steps.`);
    await expect(pane.getByRole("gridcell", { name: /: path$/ })).toHaveCount(23);
  }

  await expect(page.getByRole("heading", { name: "Both found a 24-step path" })).toBeVisible();
  await expect(page.getByText("A* Search visited 41 fewer cells than Dijkstra on this maze.")).toBeVisible();
});
