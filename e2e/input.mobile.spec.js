import { expect, test } from "@playwright/test";

test("Grid_WhenRotated_ShouldKeepTouchEdits", async ({ page, screen, viewport }) => {
  await page.goto("./");
  const grid = page.getByRole("grid", { name: "Pathfinding grid" });
  const rows = grid.getByRole("row");
  const columns = rows.first().getByRole("gridcell");
  const button = name => page.getByRole("button", { name, exact: true });
  const cell = (row, col, kind) => grid.getByRole("gridcell", {
    name: `Row ${row}, column ${col}: ${kind}`, exact: true,
  });

  async function expectBoardInView() {
    await expect(grid).toBeInViewport({ ratio: 1 });
    await expect(button("Visualize")).toBeInViewport({ ratio: 1 });
    await expect(button("Clear board")).toBeInViewport({ ratio: 1 });
  }

  await expectBoardInView();
  await button("Clear board").tap();
  const portraitRows = await rows.count();
  const portraitCols = await columns.count();
  const finishRow = Math.min(6, portraitRows);
  await cell(2, 3, "empty").tap();
  await grid.getByRole("gridcell", { name: /: start$/ }).dragTo(cell(1, 4, "empty"));
  await button("Erase").tap();
  await grid.getByRole("gridcell", { name: /: finish$/ }).dragTo(cell(finishRow, 2, "empty"));

  await expect(button("Erase")).toHaveAttribute("aria-pressed", "true");
  await expect(grid.getByRole("gridcell", { name: /: wall$/ })).toHaveCount(1);
  await expect(cell(2, 3, "wall")).toBeVisible();
  await expect(cell(1, 4, "start")).toBeVisible();
  await expect(cell(finishRow, 2, "finish")).toBeVisible();

  // Keep the main tall phone as a positive test of transposition.
  if (test.info().project.name === "mobile-webkit") {
    expect(portraitRows).toBeGreaterThan(portraitCols);
  }

  // A short phone or a tablet can already have a wide or square grid in portrait.
  const landscapeCell = (row, col, kind) => portraitRows > portraitCols
    ? cell(col, row, kind) : cell(row, col, kind);
  const device = screen ?? viewport;
  await page.setViewportSize({ width: device.height, height: device.width });
  await expect(rows).toHaveCount(Math.min(portraitRows, portraitCols));
  await expect(columns).toHaveCount(Math.max(portraitRows, portraitCols));
  await expect(grid.getByRole("gridcell", { name: /: wall$/ })).toHaveCount(1);
  await expect(landscapeCell(2, 3, "wall")).toBeVisible();
  await expect(landscapeCell(1, 4, "start")).toBeVisible();
  await expect(landscapeCell(finishRow, 2, "finish")).toBeVisible();
  await expectBoardInView();

  const width = await columns.count();
  const height = await rows.count();
  await button("Choose maze: Custom grid").tap();
  const dialog = page.getByRole("dialog", { name: "Choose a maze" });
  const sample = dialog.getByRole("button", { name: "Sample maze" });
  await expect(sample.locator("svg")).toHaveAttribute("viewBox", `0 0 ${width} ${height}`);
  await dialog.getByRole("button", { name: "Close" }).tap();

  await button("Draw").tap();
  await landscapeCell(2, 3, "wall").tap();
  await expect(landscapeCell(2, 3, "empty")).toBeVisible();
});
