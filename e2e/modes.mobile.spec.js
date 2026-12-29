import { expect, test } from "@playwright/test";
import { openWithClock } from "./helpers.js";

test("Modes_WhenUsingTouch_ShouldKeepControlsAndEditsReachable", async ({ page, screen, viewport }) => {
  await openWithClock(page);
  const button = name => page.getByRole("button", { name, exact: true });
  const left = page.getByRole("region", { name: "Left search" }).getByRole("grid");
  const right = page.getByRole("region", { name: "Right search" }).getByRole("grid");
  const cell = (grid, row, col, kind) => grid.getByRole("gridcell", {
    name: `Row ${row}, column ${col}: ${kind}`, exact: true,
  });

  async function expectReachable(...targets) {
    for (const target of targets) {
      await target.scrollIntoViewIfNeeded();
      await expect(target).toBeInViewport({ ratio: 0.99 });
    }
    const overflow = await page.locator("html").evaluate(root => root.scrollWidth - root.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }

  async function stepByTouch() {
    await button("Step by step").tap();
    const grid = page.getByRole("grid", { name: "Search grid" });
    const slider = page.getByRole("slider", { name: "Search step" });
    await expectReachable(grid, slider, button("Play"), button("Next"));
    await button("Next").tap();
    await expect(slider).toHaveValue("2");
    await expect(grid.getByRole("gridcell", { name: /: current$/ })).toHaveAttribute("aria-current", "step");
    await expect(page.getByText("1 move from start", { exact: true })).toBeVisible();
    await button("Back").tap();
    await expect(slider).toHaveValue("1");
  }

  await stepByTouch();
  await button("Compare").tap();
  await button("Clear board").tap();
  await expectReachable(left, right, button("Run both"), button("Undo"));
  const portraitRows = await left.getByRole("row").count();
  await cell(left, 2, 3, "empty").tap();
  await expect(cell(right, 2, 3, "wall")).toBeVisible();
  await button("Undo").tap();

  for (const grid of [left, right]) await expect(cell(grid, 2, 3, "empty")).toBeVisible();

  await cell(right, 2, 3, "empty").tap();
  await button("Run both").tap();
  await page.clock.fastForward(32);
  await button("Pause both").tap();
  await expect(page.getByRole("status")).toHaveText(["Paused", "Paused"]);
  await button("Resume both").tap();
  await button("Skip to end").tap();
  await expect(page.getByRole("status")).toHaveText([/^Path found\./, /^Path found\./]);

  const device = screen ?? viewport;
  await page.setViewportSize({ width: device.height, height: device.width });
  await expectReachable(left, right, button("Compare again"), button("Undo"));
  const turned = await left.getByRole("row").count() !== portraitRows;
  const [row, col] = turned ? [3, 2] : [2, 3];

  for (const grid of [left, right]) {
    await expect(grid.getByRole("gridcell")).toHaveCount(153);
    await expect(cell(grid, row, col, "wall")).toBeVisible();
  }
  await cell(left, row, col, "wall").tap();
  await expect(cell(right, row, col, "empty")).toBeVisible();
  await expect(button("Run both")).toBeEnabled();
  await stepByTouch();
});

test("Modes_WhenOnPhone_ShouldFitAtLeast150Cells", async ({ page }) => {
  // Safari's toolbars leave this much of an iPhone's screen in each orientation.
  for (const [width, height] of [[393, 659], [734, 343]]) {
    await page.setViewportSize({ width, height });
    await page.goto("./");

    for (const mode of ["Single", "Compare"]) {
      await page.getByRole("button", { name: mode, exact: true }).tap();
      const cells = page.getByRole("grid").first().getByRole("gridcell");
      await expect.poll(() => cells.count(), `${mode} at ${width}x${height}`).toBeGreaterThanOrEqual(150);
    }
  }
});

test("Compare_WhenOnPhone_ShouldShowBothSearchesOnOneScreen", async ({ page }) => {
  // Chrome on a Galaxy phone leaves the least room of the common sizes.
  await page.setViewportSize({ width: 360, height: 664 });
  await openWithClock(page);
  await page.getByRole("button", { name: "Compare", exact: true }).tap();
  const panes = ["Left", "Right"].map(side => page.getByRole("region", { name: `${side} search` }));
  const boxes = () => Promise.all(panes.map(pane => pane.getByRole("grid").boundingBox()));
  const run = page.getByRole("button", { name: "Run both" });

  for (const pane of panes) await expect(pane.getByRole("grid")).toBeVisible();

  const [left, right] = await boxes();
  expect(left.y).toBe(right.y);
  expect(left.x + left.width).toBeLessThan(right.x);

  for (const target of [...panes, run]) await expect(target).toBeInViewport({ ratio: 1 });

  // Three-digit counters must not resize the boards in the middle of a search.
  await page.getByRole("button", { name: "Clear board" }).tap();
  await run.tap();
  await page.getByRole("button", { name: "Skip to end" }).tap();
  await expect(panes[1].getByText(/^\d{3} visited$/)).toBeVisible();
  expect(await boxes()).toEqual([left, right]);
});
