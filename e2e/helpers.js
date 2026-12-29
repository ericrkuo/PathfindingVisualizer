import { expect } from "@playwright/test";

export const click = (page, name) => page.getByRole("button", { name, exact: true }).click();

export async function openWithClock(page) {
  await page.clock.install({ time: new Date("2026-01-01") });
  await page.goto("./");
  await expect(page.getByRole("grid")).toBeVisible();
  await page.clock.pauseAt(new Date("2026-01-02"));
}

// Seeking pins the 9x17 sample instead of fitting a different maze to each viewport.
export async function pinSample(page, mode = "Single") {
  await click(page, "Step by step");
  await click(page, "Next");
  await click(page, mode);
}

export async function chooseRecursiveDivision(page) {
  // The picker generates its previews when opened, before a maze is selected.
  await page.evaluate(() => {
    let seed = 42;
    Math.random = () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
  });
  await click(page, "Choose maze: Sample maze");
  await click(page, "Recursive division");
}
