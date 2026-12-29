import { env, platform } from "node:process";
import { expect, test } from "@playwright/test";
import { chooseRecursiveDivision, click, openWithClock, pinSample } from "./helpers.js";

// Suppress button transitions, not the user-started discovery wave.
test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }, info) => {
  if (info.config.updateSnapshots !== "none" && (env.CI || platform !== "linux")) {
    throw new Error("Refresh screenshots locally in mcr.microsoft.com/playwright:v1.66.0-noble.");
  }

  await openWithClock(page);
  await page.evaluate(() => globalThis.document.fonts.ready);
});

async function capture(page, name, options) {
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot(name, { fullPage: true, ...options });
}

test("Page_WhenOpened_ShouldShowSolvedSample", async ({ page }) => {
  await expect(page.getByRole("combobox")).toHaveValue("astar");
  await expect(page.getByRole("status")).toHaveText(/^Path found\./);
  await expect(page.locator(".route polyline")).toHaveAttribute("stroke-dashoffset", "0");
  await capture(page, "initial.png");
});

test("Theme_WhenSwitchedToLight_ShouldShowLightSample", async ({ page }) => {
  await click(page, "Switch to light mode");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("status")).toHaveText(/^Path found\./);
  await capture(page, "light.png");
});

test("Theme_WhenSwitchedBack_ShouldShowDarkMaze", async ({ page }) => {
  await click(page, "Switch to light mode");
  await click(page, "Switch to dark mode");
  await click(page, "Clear path");
  await expect(page.locator(".app")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("status")).toHaveText("Ready");
  await expect(page.locator(".route")).toHaveCount(0);
  await capture(page, "dark.png");
});

async function startSearch(page) {
  await pinSample(page);
  await page.getByRole("combobox").selectOption("bfs");
  await click(page, "Visualize");
  await expect(page.getByRole("status")).toHaveText("Searching");
}

test("Search_WhenDiscovering_ShouldShowGrowingCircles", async ({ page }) => {
  await startSearch(page);
  await page.clock.fastForward(40 * 22);
  await expect(page.getByText("40 visited", { exact: true })).toBeVisible();
  const circles = page.locator(".cell.discovering");
  await expect(circles).toHaveCount(39); // The start marker stays visible.
  await expect(circles.first()).toHaveCSS("animation-play-state", "paused");

  // Playwright's default would fast-forward the very keyframes we're checking.
  await capture(page, "search.png", { animations: "allow" });
});

test("Search_WhenComplete_ShouldShowFullRoute", async ({ page }) => {
  await startSearch(page);
  await page.clock.fastForward(123 * 22 + 24 * 65);
  await expect(page.getByRole("status")).toHaveText("Path found. 123 visited, 24 steps.");
  await expect(page.getByRole("gridcell", { name: /: path$/ })).toHaveCount(23);
  await expect(page.locator(".route polyline")).toHaveAttribute("stroke-dashoffset", "0");
  await capture(page, "route.png");
});

test("Maze_WhenDivided_ShouldShowSeededWalls", async ({ page }) => {
  await pinSample(page);
  await chooseRecursiveDivision(page);
  await expect(page.getByRole("status")).toHaveText("Building maze");
  await click(page, "Skip to end");
  await expect(page.getByRole("status")).toHaveText("Ready");
  await expect(page.getByRole("gridcell", { name: /: wall$/ })).toHaveCount(64);
  await capture(page, "recursive.png");
});

test("StepByStep_WhenSeeking_ShouldShowVisitAndQueue", async ({ page }) => {
  await click(page, "Step by step");
  const slider = page.getByRole("slider", { name: "Search step" });
  await slider.fill("23");
  await expect(slider).toHaveAttribute("aria-valuetext", "Step 23 of 123");
  const current = page.getByRole("gridcell", { name: "Row 3, column 5: current" });
  await expect(current).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("list", { name: "Queue" }).getByRole("listitem").first()).toHaveText("A3");
  await capture(page, "steps.png");
});

test("Compare_WhenComplete_ShouldShowBothRoutes", async ({ page }) => {
  await pinSample(page, "Compare");
  await click(page, "Run both");
  await click(page, "Skip to end");
  await expect(page.getByRole("status")).toHaveText([
    "Path found. 83 visited, 24 steps.", "Path found. 124 visited, 24 steps.",
  ]);
  await expect(page.locator(".route polyline")).toHaveCount(2);
  await capture(page, "compare.png");
});

test("Search_WhenTrapped_ShouldShowNoPath", async ({ page }) => {
  await click(page, "Clear board");
  const empty = (row, col) => page.getByRole("gridcell", { name: `Row ${row}, column ${col}: empty` });
  await page.getByRole("gridcell", { name: /: start$/ }).dragTo(empty(1, 1));

  // A diagonal wall encloses 6 + 5 + ... + 1 cells in the corner.
  for (let row = 1; row <= 7; row++) {
    await empty(row, 8 - row).click();
  }

  await click(page, "Visualize");
  await click(page, "Skip to end");
  await expect(page.getByRole("status")).toHaveText("No path found. 21 visited, 0 steps.");
  await expect(page.locator(".route")).toHaveCount(0);
  await capture(page, "no-path.png");
});
