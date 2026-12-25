import { expect, test } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const pane = (page, side) => page.getByRole("region", { name: `${side} search` });
const cell = (scope, row, col, kind) => scope.getByRole("gridcell", {
  name: `Row ${row}, column ${col}: ${kind}`, exact: true,
});
const walls = scope => scope.getByRole("gridcell", { name: /: wall$/ });
const overlays = scope => scope.getByRole("gridcell", { name: /: (visited|path)$/ });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01") });
  await page.goto("./");
  await expect(page.getByRole("grid", { name: "Pathfinding grid" })).toBeVisible();
  await page.clock.pauseAt(new Date("2026-01-02"));
});

async function moveMarker(scope, kind, row, col) {
  const marker = scope.getByRole("gridcell", { name: new RegExp(`: ${kind}$`) });
  await marker.dragTo(cell(scope, row, col, "empty"));
  await expect(marker).toHaveAccessibleName(`Row ${row}, column ${col}: ${kind}`);
}

async function expectIdle(page) {
  await expect(page.getByRole("status")).toHaveText(["Ready", "Ready"]);
  await expect(page.getByText("0 visited", { exact: true })).toHaveCount(2);
  await expect(page.getByText("0 steps", { exact: true })).toHaveCount(2);
  await expect(overlays(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "One maze, two searches" })).toBeVisible();
  await expect(button(page, "Run both")).toBeEnabled();
}

function stepView(page) {
  const grid = page.getByRole("grid", { name: "Search grid" });
  const details = page.getByRole("region", { name: "Visit details" });
  const slider = page.getByRole("slider", { name: "Search step" });
  const picker = page.getByRole("combobox", { name: "Algorithm" });
  const path = grid.getByRole("gridcell", { name: /: path$/ });
  const list = name => details.getByRole("list", { name, exact: true }).getByRole("listitem");
  const tile = (id, kind) => cell(grid, Number(id.slice(1)), id.charCodeAt(0) - 64, kind);

  async function expectVisit(step, id) {
    await expect(slider).toHaveValue(String(step));
    await expect(tile(id, step === 1 ? "start" : "current")).toHaveAttribute("aria-current", "step");
    await expect(details.getByText(id, { exact: true })).toBeVisible();
  }

  return { grid, details, slider, picker, path, list, tile, expectVisit };
}

test("StepByStep_WhenNavigating_ShouldKeepDetailsAndGridInSync", async ({ page }) => {
  const click = name => button(page, name).click();
  const { grid, details, slider, picker, list, tile, expectVisit } = stepView(page);
  await expect(button(page, "Single")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText(/^Path found\./);
  await click("Step by step");
  await expect(picker).toHaveValue("bfs");
  await expect(grid).toHaveAttribute("aria-readonly", "true");
  await expect(slider).toHaveAttribute("aria-valuetext", "Step 1 of 123");
  await expect(page.getByRole("slider")).toHaveCount(1);

  // Keep the sample anchors in their original 9-by-17 orientation.
  const rows = grid.getByRole("row");
  await expect(rows).toHaveCount(9);
  await expect(rows.first().getByRole("gridcell")).toHaveCount(17);
  await expectVisit(1, "C5");
  await expect(details.getByRole("status")).toHaveText("Paused");
  await expect(details.getByText("Starting cell")).toBeVisible();
  await expect(details.getByText("0 moves from start")).toBeVisible();
  await expect(button(page, "Back")).toBeDisabled();
  await expect(list("Queue")).toHaveText(["C4", "D5", "C6", "B5"]);
  await tile("A1", "empty").click();
  await expect(tile("A1", "empty")).toBeVisible();
  await click("Next");
  await expectVisit(2, "C4");
  await click("Back");
  await expectVisit(1, "C5");

  // Seeking alone pins the sample; Single must not substitute its fitted, solved example.
  await click("Single");
  await expect(page.getByRole("status")).toHaveText("Ready");
  await expect(page.getByRole("gridcell")).toHaveCount(153);
  await expect(walls(page)).toHaveCount(21);
  await click("Step by step");
  await slider.fill("23");
  await expectVisit(23, "E3");
  await expect(details.getByText("4 moves from start")).toBeVisible();
  await expect(details.getByText("Reached from D3")).toBeVisible();
  await expect(list("Neighbor checks")).toHaveText([
    /^E2\s*In queue$/, /^F3\s*Added to queue$/, /^E4\s*Wall$/, /^D3\s*Visited$/,
  ]);
  const queue = ["A3", "D8", "C9", "B8", "A7", "D1", "B1", "E2", "A2", "F3"];
  await expect(list("Queue")).toHaveText(queue);
  await expect(tile("F3", "queued")).toBeVisible();
  await click("Next");
  await expectVisit(24, "A3");
  await expect(list("Queue")).toHaveText(queue.slice(1));
  await click("Back");
  await expectVisit(23, "E3");
  await expect(list("Queue")).toHaveText(queue);
});

test("StepByStep_WhenPlaying_ShouldPauseRewindAndReplay", async ({ page }) => {
  const click = name => button(page, name).click();
  const { grid, details, slider, path, tile, expectVisit } = stepView(page);
  const route = grid.locator(".route");
  await click("Step by step");
  await slider.fill("73");
  await expectVisit(73, "J5");

  // The root remains a marker, and the current cell has its own label.
  await expect(grid.getByRole("gridcell", { name: /: visited$/ })).toHaveCount(71);
  await click("Play");
  await page.clock.fastForward(64);
  await expectVisit(74, "K6");
  await click("Pause");
  await page.clock.fastForward(5000);
  await expectVisit(74, "K6");
  await expect(details.getByRole("status")).toHaveText("Paused");
  await click("Resume");
  await page.clock.fastForward(64);
  await expectVisit(75, "L7");
  await click("Restart search");
  await page.clock.fastForward(500);
  await expectVisit(1, "C5");

  await slider.fill("122");
  await expectVisit(122, "P4");
  await expect(path).toHaveCount(0);
  await expect(route).toHaveCount(0);
  await click("Play");
  await page.clock.fastForward(1700);
  await expect(slider).toHaveValue("123");
  await expect(button(page, "Next")).toBeDisabled();
  await expect(details.getByRole("status")).toHaveText("Found");
  await expect(details.getByText("O5", { exact: true })).toBeVisible();
  await expect(details.getByText("24 moves", { exact: true })).toBeVisible();
  await expect(path).toHaveCount(23);
  await expect(route.locator("polyline")).toHaveAttribute("stroke-dashoffset", "0");
  await expect(tile("J5", "path")).toBeVisible();
  await click("Back");
  await expectVisit(122, "P4");
  await expect(path).toHaveCount(0);
  await expect(route).toHaveCount(0);
  await slider.fill("23");
  await expectVisit(23, "E3");
  await expect(grid.getByRole("gridcell", { name: /: visited$/ })).toHaveCount(21);
  await expect(tile("J5", "empty")).toBeVisible();
  await slider.fill("123");
  await expect(path).toHaveCount(23);
  await click("Replay");
  await expectVisit(1, "C5");
  await expect(overlays(grid)).toHaveCount(0);
  await page.clock.fastForward(64);
  await expectVisit(2, "C4");
  await slider.fill("23");
  await page.clock.fastForward(500);
  await expectVisit(23, "E3");
});

test("StepByStep_WhenChangingAlgorithms_ShouldShowTheActualFrontier", async ({ page }) => {
  const click = name => button(page, name).click();
  const { details, slider, picker, list, expectVisit } = stepView(page);
  await click("Step by step");
  await click("Play");
  await page.clock.fastForward(64);
  await expectVisit(2, "C4");

  for (const [key, structure, firstCell, visits] of [
    ["iddfs",    "New at this limit", "C5", 121],
    ["astar",    "Priority queue",    "D5",  83],
    ["dijkstra", "Priority queue",    "C4", 124],
    ["greedy",   "Priority queue",    "D5",  26],
  ]) {
    await picker.selectOption(key);
    await expect(picker).toHaveValue(key);
    await page.clock.fastForward(500);
    await expect(slider).toHaveAttribute("aria-valuetext", `Step 1 of ${visits}`);
    await expect(list(structure).first()).toHaveText(firstCell);
  }

  await picker.selectOption("bidirectional");
  await expect(list("Start layer 0")).toHaveText(["C5"]);
  await click("Next");
  await expect(list("Finish layer 0")).toHaveText(["O5"]);
  await slider.press("End");

  // G9 is the last discovery, but the two parent chains join at I7.
  await expect(details.getByText("Searches met", { exact: true })).toBeVisible();
  await expect(details.getByText("I7", { exact: true })).toBeVisible();
  await picker.selectOption("dfs");
  await expectVisit(1, "C5");
  await expect(list("Stack")).toHaveText(["B5", "C6", "D5", "C4"]);
  await click("Next");
  await expectVisit(2, "B5");
});

test("StepByStep_WhenBoxedIn_ShouldStopAfterOneVisit", async ({ page }) => {
  const click = name => button(page, name).click();
  const { details, slider, picker, path } = stepView(page);
  await click("Step by step");
  await picker.selectOption("dfs");
  await click("Choose maze: Sample maze");
  await click("Sample maze");
  await expect(page.getByRole("status")).toContainText("Building maze");
  await page.clock.fastForward(2000);
  await expect(details.getByRole("status")).toHaveText("Paused");
  await page.clock.fastForward(500);
  await expect(slider).toHaveValue("1");

  await click("Single");
  await click("Clear board");
  const editor = page.getByRole("grid", { name: "Pathfinding grid" });
  await moveMarker(editor, "start", 1, 1);
  await cell(editor, 1, 2, "empty").click();
  await cell(editor, 2, 1, "empty").click();
  await click("Step by step");
  await expect(picker).toHaveValue("dfs");
  await expect(slider).toHaveAttribute("aria-valuetext", "Step 1 of 1");
  await expect(slider).toBeDisabled();

  for (const control of ["Back", "Next", "Replay"]) await expect(button(page, control)).toBeDisabled();

  await expect(details.getByRole("status")).toHaveText("No path");
  await expect(details.getByText("0 moves", { exact: true })).toBeVisible();
  await expect(path).toHaveCount(0);
});

test("Compare_WhenPlaying_ShouldFinishEachSideIndependently", async ({ page }) => {
  const click = name => button(page, name).click();
  const left = pane(page, "Left");
  const right = pane(page, "Right");
  const leftPicker = left.getByRole("combobox", { name: "Left algorithm" });
  const rightPicker = right.getByRole("combobox", { name: "Right algorithm" });
  await click("Compare");
  await expect(leftPicker).toHaveValue("astar");
  await expect(rightPicker).toHaveValue("dijkstra");
  await expect(page.getByRole("slider")).toHaveCount(0);
  await click("Clear board");
  await moveMarker(left, "start", 1, 1);
  await moveMarker(right, "finish", 1, 5);

  // The only alternative to the top row is a two-cell dead end below the start.
  for (const [row, col] of [[2, 2], [2, 3], [2, 4], [3, 2], [4, 1]]) {
    await cell(left, row, col, "empty").click();
  }

  async function expectVisits(a, b) {
    await expect(left.getByText(`${a} visited`, { exact: true })).toBeVisible();
    await expect(right.getByText(`${b} visited`, { exact: true })).toBeVisible();
  }

  async function expectResult(a, b, verdict) {
    for (const [side, visits] of [[left, a], [right, b]]) {
      await expect(side.getByRole("status")).toHaveText(`Path found. ${visits} visited, 4 steps.`);
      await expect(side.getByRole("gridcell", { name: /^Row 1, column [2-4]: path$/ })).toHaveCount(3);
    }
    await expect(page.getByRole("heading", { name: "Both found a 4-step path" })).toBeVisible();
    await expect(page.getByText(verdict, { exact: true })).toBeVisible();
  }

  await click("Run both");
  await expectVisits(0, 0);
  await page.clock.fastForward(16);
  await expectVisits(1, 1);
  await page.clock.fastForward(16);
  await expectVisits(2, 2);
  await click("Pause both");
  await page.clock.fastForward(2000);
  await expect(page.getByRole("status")).toHaveText(["Paused", "Paused"]);
  await expectVisits(2, 2);
  await expect(leftPicker).toBeDisabled();
  await expect(rightPicker).toBeDisabled();
  await expect(button(page, "Undo")).toBeDisabled();
  await click("Resume both");

  // Sample at 68, 84 and 100 ms of playback: visits take 13 ms each.
  await page.clock.fastForward(36);
  await expectVisits(5, 5);
  await expect(page.getByRole("status")).toHaveText(["Tracing path", "Searching"]);
  await expect(cell(left, 3, 1, "empty")).toBeVisible();
  await expect(cell(right, 3, 1, "visited")).toBeVisible();
  await page.clock.fastForward(16);
  await expectVisits(5, 6);
  await page.clock.fastForward(16);
  await expectVisits(5, 7);
  await page.clock.fastForward(230);
  await expect(page.getByRole("status")).toHaveText(["Path found. 5 visited, 4 steps.", "Tracing path"]);
  await expect(right.getByText("3 steps", { exact: true })).toBeVisible();
  await page.clock.fastForward(32);
  const verdict = "A* Search visited 2 fewer cells than Dijkstra on this maze.";
  await expectResult(5, 7, verdict);

  await click("Compare again");
  await expectVisits(0, 0);
  await expect(overlays(page)).toHaveCount(0);
  await page.clock.fastForward(32);
  await expectVisits(2, 2);
  await click("Skip to end");
  await expectResult(5, 7, verdict);

  await leftPicker.selectOption("bfs");
  await expect(rightPicker).toHaveValue("dijkstra");
  await page.clock.fastForward(1000);
  await expectIdle(page);
  await click("Run both");
  await click("Skip to end");
  await expectResult(7, 7, "Both searches visited the same number of cells.");
  await rightPicker.selectOption("greedy");
  await expect(leftPicker).toHaveValue("bfs");
  await expectIdle(page);
  await click("Run both");
  await click("Skip to end");
  await expectResult(7, 5, "Greedy visited 2 fewer cells than BFS on this maze.");
});

test("Compare_WhenEitherPaneChanges_ShouldShareEditsWithoutRerunning", async ({ page }) => {
  const click = name => button(page, name).click();
  const left = pane(page, "Left");
  const right = pane(page, "Right");
  const leftPicker = left.getByRole("combobox", { name: "Left algorithm" });
  const rightPicker = right.getByRole("combobox", { name: "Right algorithm" });
  const wallNames = side => walls(side).evaluateAll(items => items.map(item => item.getAttribute("aria-label")));

  // Play without first seeking or editing. Only the board should follow us into Compare.
  await click("Step by step");
  await click("Play");
  await page.clock.fastForward(64);
  await expect(page.getByRole("slider", { name: "Search step" })).toHaveValue("2");
  await click("Compare");
  await page.clock.fastForward(2000);
  await expectIdle(page);
  await expect(left.getByRole("gridcell")).toHaveCount(153);
  await expect(walls(left)).toHaveCount(21);
  const sample = await wallNames(left);
  expect(await wallNames(right)).toEqual(sample);
  await leftPicker.selectOption("bfs");
  await rightPicker.selectOption("dfs");
  await click("Clear board");
  const turned = await left.getByRole("row").count() === 17;
  const exit = turned ? [2, 1] : [1, 2];
  const below = turned ? [1, 2] : [2, 1];
  const goal = turned ? [3, 1] : [1, 3];
  await moveMarker(left, "start", 1, 1);
  await moveMarker(right, "finish", ...goal);

  async function expectShared(...locations) {
    for (const side of [left, right]) {
      await expect(cell(side, 1, 1, "start")).toBeVisible();
      await expect(cell(side, ...goal, "finish")).toBeVisible();
      await expect(walls(side)).toHaveCount(locations.length);
      for (const [row, col] of locations) await expect(cell(side, row, col, "wall")).toBeVisible();
    }
  }

  await cell(left, ...exit, "empty").click();
  await cell(right, ...below, "empty").click();
  await expectShared(exit, below);
  await cell(right, ...exit, "wall").click();
  await expectShared(below);
  await click("Undo");
  await expectShared(exit, below);
  await expectIdle(page);
  await click("Run both");
  await page.clock.fastForward(32);
  const blocked = "No path found. 1 visited, 0 steps.";
  await expect(page.getByRole("status")).toHaveText([blocked, blocked]);
  await expect(page.getByRole("heading", { name: "Neither search found a path" })).toBeVisible();
  await expect(overlays(page)).toHaveCount(0);

  await cell(left, ...exit, "wall").click();
  await expectShared(below);
  await page.clock.fastForward(2000);
  await expectIdle(page);
  await click("Run both");
  await click("Skip to end");

  // Both go through the gap. Only DFS takes the long branch through the second row.
  for (const side of [left, right]) await expect(cell(side, ...exit, "path")).toBeVisible();
  await expect(cell(left, 2, 2, "empty")).toBeVisible();
  await expect(cell(right, 2, 2, "path")).toBeVisible();
  await click("Choose maze: Custom grid");
  await click("Sample maze");
  await expect(page.getByRole("status")).toHaveText(["Building maze", "Building maze"]);
  await page.clock.fastForward(3000);
  await expectIdle(page);

  for (const side of [left, right]) {
    expect(await wallNames(side)).toEqual(sample);
    await expect(cell(side, 1, 1, "start")).toBeVisible();
    await expect(cell(side, ...goal, "finish")).toBeVisible();
  }

  await click("Run both");
  await page.clock.fastForward(16);
  await expect(page.getByRole("status")).toHaveText(["Searching", "Searching"]);
  await click("Single");
  await page.clock.fastForward(2000);
  await expect(page.getByRole("status")).toHaveText("Ready");
  await expect(overlays(page)).toHaveCount(0);
  const singlePicker = page.getByRole("combobox", { name: "Algorithm", exact: true });
  await singlePicker.selectOption("greedy");
  await click("Undo");
  await click("Compare");
  await page.clock.fastForward(2000);
  await expect(leftPicker).toHaveValue("bfs");
  await expect(rightPicker).toHaveValue("dfs");
  await expectShared(below);
  await expectIdle(page);
  await click("Single");
  await expect(singlePicker).toHaveValue("greedy");
  await click("Visualize");
  await page.clock.fastForward(2000);
  await expect(page.getByRole("status")).toHaveText("Path found. 3 visited, 2 steps.");
});
