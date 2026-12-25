import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "node:process";
import { URL } from "node:url";
import { expect, test } from "@playwright/test";

test("Pages_WhenOpeningTheSite_ShouldLoadAssetsFromItsOwnDirectory", async ({ page, baseURL }) => {
  const preview = env.PAGES_PREVIEW_PR ? `pr-preview/pr-${env.PAGES_PREVIEW_PR}/` : "";
  const expectedURL = new URL(`/PathfindingVisualizer/${preview}`, baseURL).href;

  await page.goto("./");
  await expect(page).toHaveURL(expectedURL);
  await expect(page.getByRole("grid")).toBeVisible();

  const assets = await page.locator("script[src], link[href], img[src]").evaluateAll(
    elements => elements.map(element => element.src || element.href),
  );
  expect(assets).toContain(`${expectedURL}manifest.json`);

  for (const asset of assets) {
    expect(asset.startsWith(expectedURL), asset).toBe(true);
  }
});

test("ClearPath_WhenSampleSolved_ShouldKeepWalls", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Pathfinding Visualizer" })).toBeVisible();
  const walls = page.getByRole("gridcell", { name: /: wall$/ });
  const clearPath = page.getByRole("button", { name: "Clear path" });
  const clearBoard = page.getByRole("button", { name: "Clear board" });
  await expect(page.getByRole("status")).toHaveText(/^Path found\./);
  await expect(page.getByRole("gridcell", { name: /: path$/ }).first()).toBeVisible();
  await expect(walls.first()).toBeVisible();
  const wallCount = await walls.count();

  await clearPath.click();
  await expect(page.getByRole("status")).toHaveText("Ready");
  await expect(page.getByRole("gridcell", { name: /: (visited|path)$/ })).toHaveCount(0);
  await expect(page.getByText("0 visited", { exact: true })).toBeVisible();
  await expect(page.getByText("0 steps", { exact: true })).toBeVisible();
  await expect(walls).toHaveCount(wallCount);
  await expect(clearPath).toBeDisabled();

  await clearBoard.click();
  await expect(walls).toHaveCount(0);
  await expect(clearBoard).toBeDisabled();
});

async function openWithClock(page) {
  await page.clock.install({ time: new Date("2026-01-01") });
  await page.goto("./");
  await expect(page.getByRole("grid")).toBeVisible();
  await page.clock.pauseAt(new Date("2026-01-02"));
}

async function dragMarker(page, kind, row, col) {
  const marker = page.getByRole("gridcell", { name: new RegExp(`: ${kind}$`) });
  const destination = `Row ${row}, column ${col}`;
  await marker.dragTo(page.getByRole("gridcell", { name: `${destination}: empty` }));
  await expect(marker).toHaveAccessibleName(`${destination}: ${kind}`);
}

test("Maze_WhenDividing_ShouldSweepAcrossAndSettleEachWall", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openWithClock(page);
  const button = name => page.getByRole("button", { name, exact: true });
  const walls = page.getByRole("gridcell", { name: /: wall$/ });
  await button("Switch to light mode").click();
  await button("Choose maze: Sample maze").click();
  await button("Recursive division").click();

  await expect(walls).toHaveCount(1);
  const firstName = await walls.first().getAttribute("aria-label");
  const first = page.getByRole("gridcell", { name: firstName, exact: true });
  const appearance = () => first.evaluate(cell => {
    const style = cell.ownerDocument.defaultView.getComputedStyle(cell);
    return {
      scale: cell.getBoundingClientRect().width / Number.parseFloat(style.width),
      color: style.backgroundColor,
    };
  });
  const initial = await appearance();
  expect(initial.scale).toBeCloseTo(1.2, 2);
  expect(initial.color).toMatch(/^rgba\(12, 53, 71, 0\.29/);

  await page.clock.runFor(48);
  await expect(walls).toHaveCount(5);
  await expect(walls.first()).toHaveAccessibleName(firstName);
  expect(await walls.evaluateAll(cells => cells.every(cell => cell.parentNode === cells[0].parentNode))).toBe(true);
  const settling = await appearance();
  expect(settling.scale).toBeCloseTo(1.15, 2);
  expect(settling.color).toMatch(/^rgba\(12, 53, 71, 0\.5/);

  await button("Pause").click();
  await page.clock.fastForward(2500);
  await expect(walls).toHaveCount(5);
  expect(await appearance()).toEqual(settling);

  await button("Resume").click();
  await page.clock.runFor(160);
  await expect(walls).toHaveCount(21);
  await expect(first).toHaveCSS("transform", "none");
  await expect(first).toHaveCSS("background-color", "rgb(12, 53, 71)");

  await button("Skip to end").click();
  await expect(page.getByRole("status")).toHaveText("Ready");
  expect(await walls.count()).toBeGreaterThan(21);
  await expect(page.locator(".wall.placing")).toHaveCount(0);
});

test("AlgorithmInfo_WhenSelectionChanges_ShouldShowTheLocalImplementation", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("grid").waitFor();
  await page.context().setOffline(true);
  const picker = page.getByRole("combobox", { name: "Algorithm" });
  const source = file => readFile(join("src", "Algorithms", file), "utf8");

  for (const [selection, file] of [
    ["astar",         "Astar.js"],
    ["dijkstra",      "Dijkstra.js"],
    ["bfs",           "BFS.js"],
    ["dfs",           "DFS.js"],
    ["iddfs",         "IDDFS.js"],
    ["greedy",        "GreedyBestFS.js"],
    ["bidirectional", "BiDirectional.js"],
  ]) {
    await picker.selectOption(selection);
    const name = await picker.locator("option:checked").textContent();
    const info = page.getByRole("button", { name: `Info & code for ${name}` });
    await expect(info).toBeInViewport({ ratio: 1 });
    await info.click();

    const dialog = page.getByRole("dialog", { name });
    const preview = dialog.locator("pre code").first();
    await expect(dialog.getByRole("heading", { name: "How it works" })).toBeVisible();
    await expect(preview.locator(".source-comment").first()).toBeVisible();
    await expect(preview).toHaveText(await source(file));
    await expect(dialog.getByRole("link")).toHaveCount(0);

    if (selection === "iddfs") {
      await expect(dialog.locator("p").first()).toContainText("The IDDFS algorithm does not guarantee the shortest path.");
      await expect(dialog.getByText("On this grid:").locator("..")).toContainText("Every move costs one step");
    }

    if (selection === "astar") {
      await expect(dialog.locator("pre code").nth(1)).toHaveText(await source("BestFirst.js"));
      await dialog.getByText("Grid neighbors and path reconstruction").click();
      await expect(dialog.locator("pre code").last()).toHaveText(await source("Grid.js"));
      await expect.poll(() => dialog.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    }

    await dialog.getByRole("button", { name: "Close" }).click();
  }
});

test("Discovery_WhenCellIsVisited_ShouldGrowThroughTurquoiseAndSettleGreen", async ({ page }) => {
  await expectDiscoveryWave(page, "no-preference");
});

test("Discovery_WhenSystemReducesMotion_ShouldStillGrowOnVisualize", async ({ page }) => {
  await expectDiscoveryWave(page, "reduce");
});

async function expectDiscoveryWave(page, reducedMotion) {
  await page.emulateMedia({ reducedMotion });
  await openWithClock(page);
  const button = name => page.getByRole("button", { name, exact: true });
  await button("Clear board").click();
  await page.getByRole("combobox").selectOption("bfs");
  await dragMarker(page, "start", 1, 1);

  const neighbor = page.getByRole("gridcell", { name: "Row 1, column 2: visited" });
  const sample = () => neighbor.evaluate(cell => {
    const style = cell.ownerDocument.defaultView.getComputedStyle(cell);
    const [red, green, blue] = style.backgroundColor.match(/\d+/g).map(Number);
    return { red, green, blue, radius: style.borderRadius, scale: cell.getBoundingClientRect().width / Number.parseFloat(style.width) };
  });

  await button("Visualize").click();
  await page.clock.runFor(200);
  const seed = await sample();
  expect(seed.scale).toBeLessThan(0.65);
  expect(seed.green).toBeGreaterThan(seed.blue);

  await page.clock.runFor(600);
  const middle = await sample();
  expect(middle.blue).toBeGreaterThan(seed.blue + 80);
  await button("Pause").click();
  await page.clock.fastForward(2000);
  expect(await sample()).toEqual(middle);

  await button("Resume").click();
  await page.clock.runFor(360);
  expect((await sample()).scale).toBeGreaterThan(1.1);
  await page.clock.runFor(500);
  const settled = await sample();
  expect(settled.scale).toBeCloseTo(1, 2);
  expect(settled.radius).not.toBe(seed.radius);
  expect(settled.green).toBeGreaterThan(settled.red);
  expect(settled.blue).toBeLessThan(seed.blue);
}

test("Visualize_WhenBfsSelected_ShouldAnimateDetour", async ({ page }) => {
  await openWithClock(page);
  const button = name => page.getByRole("button", { name, exact: true });
  const algorithm = page.getByRole("combobox", { name: "Algorithm" });
  const status = page.getByRole("status");
  await expect(algorithm).toHaveValue("astar");
  await algorithm.selectOption({ label: "Breadth-First Search" });
  await expect(algorithm).toHaveValue("bfs");
  await expect(status).toHaveText("Ready");
  await expect(page.getByRole("gridcell", { name: /: path$/ })).toHaveCount(0);

  // S # F in the top corner: BFS visits eight cells, not A*'s five.
  await button("Clear board").click();
  await page.getByRole("gridcell", { name: "Row 1, column 2: empty" }).click();
  await dragMarker(page, "start", 1, 1);
  await dragMarker(page, "finish", 1, 3);

  await button("Visualize").click();
  await expect(status).toHaveText("Searching");
  await expect(button("Pause")).toBeVisible();
  await expect(algorithm).toBeDisabled();
  await page.clock.runFor(100);
  await expect(page.getByText(/^[1-7] visited$/)).toBeVisible();
  await page.clock.runFor(168);
  await expect(status).toHaveText("Tracing path");
  const tip = page.locator(".route circle");
  await expect(page.getByText("1 step", { exact: true })).toBeVisible();
  const firstPosition = await tip.boundingBox();

  // The line advances from left to right while the counter still shows one completed step.
  await page.clock.runFor(24);
  await expect(page.getByText("1 step", { exact: true })).toBeVisible();
  expect((await tip.boundingBox()).x).toBeGreaterThan(firstPosition.x);

  await page.clock.resume();
  await expect(status).toHaveText("Path found. 8 visited, 4 steps.");
  await expect(tip).toHaveCount(0);
  await expect(page.getByText("8 visited", { exact: true })).toBeVisible();
  await expect(page.getByText("4 steps", { exact: true })).toBeVisible();
  await expect(page.getByRole("gridcell", { name: /^Row 2, column [1-3]: path$/ })).toHaveCount(3);
  await expect(algorithm).toBeEnabled();
  await expect(button("Visualize")).toBeEnabled();
});

test("Playback_WhenPaused_ShouldResumeAndCancel", async ({ page }) => {
  await openWithClock(page);
  const button = name => page.getByRole("button", { name, exact: true });
  const status = page.getByRole("status");
  const visits = page.getByText(/^\d+ visited$/);
  const count = async () => Number.parseInt(await visits.innerText(), 10);

  await button("Visualize").click();
  await expect(status).toHaveText("Searching");
  await expect(visits).toHaveText("0 visited");
  await page.clock.runFor(200);
  await expect.poll(count).toBeGreaterThan(0);
  const paused = await count();
  await button("Pause").click();
  await expect(status).toHaveText("Paused");
  await page.clock.fastForward(5000);
  await expect(visits).toHaveText(`${paused} visited`);

  await button("Resume").click();
  await page.clock.runFor(200);
  await expect(status).toHaveText("Searching");
  await expect.poll(count).toBeGreaterThan(paused);

  await button("Clear path").click();
  await expect(status).toHaveText("Ready");
  await page.clock.runFor(5000);
  await expect(visits).toHaveText("0 visited");
  await expect(page.getByRole("gridcell", { name: /: (visited|path)$/ })).toHaveCount(0);
  await expect(button("Visualize")).toBeEnabled();
});
