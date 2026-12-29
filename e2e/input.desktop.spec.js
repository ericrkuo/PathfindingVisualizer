import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("grid")).toBeVisible();
  await page.getByRole("button", { name: "Clear board" }).click();
});

test("Draw_WhenDragged_ShouldUndoWholeStroke", async ({ page }) => {
  const cell = col => page.getByRole("gridcell", { name: `Row 1, column ${col}: empty` });
  const end = await cell(6).boundingBox();
  await cell(2).hover();
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 2 });
  await page.mouse.up();

  await expect(page.getByRole("gridcell", { name: /^Row 1, column [2-6]: wall$/ })).toHaveCount(5);
  await expect(page.getByText("5 walls", { exact: true })).toBeVisible();
  await page.getByRole("grid").press("Control+z");
  await expect(page.getByRole("gridcell", { name: /: wall$/ })).toHaveCount(0);
});

test("Marker_WhenDraggedInEraseMode_ShouldLeaveWallsIntactAndUndoInOneStep", async ({ page }) => {
  const tools = page.getByRole("group", { name: "Editing tools" });
  const start = page.getByRole("gridcell", { name: /: start$/ });
  const origin = await start.getAttribute("aria-label");
  const cell = col => page.getByRole("gridcell", { name: new RegExp(`^Row 1, column ${col}:`) });
  await expect(tools.getByRole("button")).toHaveText(["Draw", "Erase"]);
  await cell(2).click();
  await tools.getByRole("button", { name: "Erase" }).click();

  await start.hover();
  await expect(start).toHaveCSS("cursor", "grab");
  await page.mouse.down();
  await expect(page.getByRole("grid")).toHaveCSS("cursor", "grabbing");

  for (const col of [1, 2, 3]) {
    const box = await cell(col).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  }

  await page.mouse.up();
  await expect(cell(3)).toHaveAccessibleName("Row 1, column 3: start");
  await expect(cell(2)).toHaveAccessibleName("Row 1, column 2: wall");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(start).toHaveAccessibleName(origin);
  await expect(cell(2)).toHaveAccessibleName("Row 1, column 2: wall");
});

test("Marker_WhenSwipedQuickly_ShouldAcceptTheNextTap", { tag: "@cdp" }, async ({ page }) => {
  // Playwright's dragTo uses a mouse. Only a native touch sequence exercises Chromium's fling handling.
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });

  async function center(locator) {
    const { x, y, width, height } = await locator.boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  }

  const from = await center(page.getByRole("gridcell", { name: /: finish$/ }));
  const to = await center(page.getByRole("gridcell", { name: "Row 1, column 3: empty" }));
  const tab = await center(page.getByRole("button", { name: "Step by step" }));
  await touch("touchStart", from);

  for (const fraction of [0.25, 0.5, 0.75, 1]) {
    await touch("touchMove", {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    });
  }

  await touch("touchEnd");
  await touch("touchStart", tab);
  await touch("touchEnd");

  const grid = page.getByRole("grid", { name: "Search grid" });
  await expect(grid.getByRole("gridcell", { name: "Row 1, column 3: finish" })).toBeVisible();
});

test("Marker_WhenTouchedJustBeside_ShouldPickItUpWithoutDrawing", { tag: "@cdp" }, async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 659 });
  await page.reload();
  await page.getByRole("button", { name: "Clear board" }).click();
  const client = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  const start = page.getByRole("gridcell", { name: /: start$/ });
  const walls = page.getByRole("gridcell", { name: /: wall$/ });
  const label = await start.getAttribute("aria-label");
  const [row, col] = label.match(/\d+/g).map(Number);
  const next = page.getByRole("gridcell", { name: new RegExp(`^Row ${row}, column ${col + 1}:`) });

  async function center(locator) {
    const { x, y, width, height } = await locator.boundingBox();
    return { x: x + width / 2, y: y + height / 2 };
  }

  const from = await center(start);
  const neighbor = await center(next);
  const cell = neighbor.x - from.x;
  const beside = { x: from.x + 0.7 * cell, y: from.y };

  // A tap in the next cell, but close to the marker.
  await touch("touchStart", beside);
  await touch("touchEnd");
  await expect(start).toHaveAccessibleName(label);
  await expect(walls).toHaveCount(0);

  // The marker keeps its distance from the finger, so it moves exactly as far as the finger does.
  await touch("touchStart", beside);
  await touch("touchMove", { x: beside.x + 3 * cell, y: beside.y - 2 * cell });
  await touch("touchEnd");
  await expect(start).toHaveAccessibleName(`Row ${row - 2}, column ${col + 3}: start`);
  await expect(walls).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();

  // The middle of the next cell still draws.
  await touch("touchStart", neighbor);
  await touch("touchEnd");
  await expect(next).toHaveAccessibleName(`Row ${row}, column ${col + 1}: wall`);
  await expect(start).toHaveAccessibleName(label);
});

test("Visualize_WhenBoxedByKeys_ShouldShowNoPath", async ({ page }) => {
  const grid = page.getByRole("grid");
  const visualize = page.getByRole("button", { name: "Visualize" });
  const status = page.getByRole("status");
  await page.getByRole("gridcell", { name: "Row 1, column 2: empty" }).click();
  await grid.press("ArrowLeft");
  await grid.press("s");
  await grid.press("ArrowDown");
  await grid.press("Space");
  await expect(page.getByRole("gridcell", { name: "Row 1, column 1: start" })).toBeVisible();
  await expect(page.getByRole("gridcell", { name: "Row 2, column 1: wall" })).toBeVisible();

  await visualize.click();
  await expect(status).toHaveText("No path found. 1 visited, 0 steps.");
  await expect(page.getByRole("gridcell", { name: /: path$/ })).toHaveCount(0);

  await grid.press("Delete");
  await grid.press("f");
  await visualize.click();
  await expect(status).toHaveText("Path found. 2 visited, 1 step.");
});
