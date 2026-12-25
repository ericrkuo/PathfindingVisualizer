import assert from "node:assert/strict";
import { test } from "node:test";
import { compareSearches, comparisonSummary } from "../src/PathfindingVisualizer/comparison.js";
import { frameAt, progressAt } from "../src/PathfindingVisualizer/timeline.js";

function progress({ results, timeline }, elapsed) {
  return results.map((result, side) => progressAt(result, frameAt(timeline.tracks[side], elapsed)));
}

test("Compare_WhenOneSearchFinishes_ShouldAdvanceOnlyTheOther", () => {
  const board = { rows: 3, cols: 5, start: 7, finish: 5, walls: new Set() };

  for (const keys of [["dfs", "iddfs"], ["iddfs", "dfs"]]) {
    const comparison = compareSearches(board, keys);
    const { results, timeline } = comparison;
    const dfs = keys.indexOf("dfs");
    const iddfs = 1 - dfs;
    assert.deepEqual(results[dfs], { visited: [7, 6, 5], path: [7, 6, 5] });
    assert.deepEqual(results[iddfs], { visited: [7, 6, 12, 8, 2, 5], path: [7, 6, 5] });

    for (const [ms, fast, slow] of [
      [ 0, 0, 0],
      [12, 0, 0],
      [13, 1, 1],
      [26, 2, 2],
      [39, 3, 3],
      [52, 3, 4],
      [65, 3, 5],
      [78, 3, 6],
    ]) {
      const counts = progress(comparison, ms);
      assert.deepEqual([counts[dfs].visitedCount, counts[iddfs].visitedCount], [fast, slow], `${keys} at ${ms}ms`);
    }

    // DFS starts drawing at 39 ms, not when IDDFS reaches the goal at 78 ms.
    assert.ok(frameAt(timeline.tracks[dfs], 52).traced > 0);
    assert.equal(frameAt(timeline.tracks[iddfs], 52).traced, 0);
    const split = progress(comparison, 169);
    assert.deepEqual(split[dfs], { visitedCount: 3, steps: 2 });
    assert.deepEqual(split[iddfs], { visitedCount: 6, steps: 1 });
    assert.equal(timeline.duration, 208);
    const end = progress(comparison, 208);
    assert.deepEqual(end[dfs], { visitedCount: 3, steps: 2 });
    assert.deepEqual(end[iddfs], { visitedCount: 6, steps: 2 });
    assert.deepEqual(progress(comparison, 1000), end);
    assert.deepEqual(comparisonSummary(results, keys), {
      title: "Both found a 2-step path",
      detail: "DFS visited 3 fewer cells than IDDFS on this maze.",
    });
  }
});

test("Compare_WhenRoutesDiffer_ShouldSeparateMovesFromVisits", () => {
  const board = { rows: 2, cols: 3, start: 1, finish: 4, walls: new Set() };
  const keys = ["bfs", "dfs"];
  const comparison = compareSearches(board, keys);
  assert.deepEqual(comparison.results, [
    { visited: [1, 2, 4], path: [1, 4] },
    { visited: [1, 0, 3, 4], path: [1, 0, 3, 4] },
  ]);
  assert.deepEqual(progress(comparison, comparison.timeline.duration), [
    { visitedCount: 3, steps: 1 }, { visitedCount: 4, steps: 3 },
  ]);
  assert.deepEqual(comparisonSummary(comparison.results, keys), {
    title: "BFS found a path 2 steps shorter",
    detail: "BFS visited 1 fewer cell than DFS on this maze.",
  });
});

test("Compare_WhenTheLongerRouteVisitsFewerCells_ShouldReportBothWinners", () => {
  const board = { rows: 3, cols: 3, start: 4, finish: 8, walls: new Set() };
  const keys = ["dfs", "bfs"];
  const { results } = compareSearches(board, keys);

  assert.deepEqual(results.map(result => result.path), [[4, 3, 6, 7, 8], [4, 5, 8]]);
  assert.deepEqual(comparisonSummary(results, keys), {
    title: "BFS found a path 2 steps shorter",
    detail: "DFS visited 3 fewer cells than BFS on this maze.",
  });
});

test("Compare_WhenCountsMatch_ShouldReportATie", () => {
  const board = { rows: 1, cols: 3, start: 0, finish: 2, walls: new Set() };
  const keys = ["bfs", "dfs"];
  const { results } = compareSearches(board, keys);

  for (const result of results) {
    assert.deepEqual(result, { visited: [0, 1, 2], path: [0, 1, 2] });
  }
  assert.deepEqual(comparisonSummary(results, keys), {
    title: "Both found a 2-step path",
    detail: "Both searches visited the same number of cells.",
  });
});

test("Compare_WhenBlocked_ShouldPreserveVisitsWithoutARoute", () => {
  const board = { rows: 1, cols: 3, start: 0, finish: 2, walls: new Set([1]) };
  const keys = ["bfs", "bidirectional"];
  const comparison = compareSearches(board, keys);
  assert.deepEqual(comparison.results, [{ visited: [0], path: [] }, { visited: [0, 2], path: [] }]);
  assert.equal(comparison.timeline.duration, 26);
  assert.deepEqual(progress(comparison, 26), [{ visitedCount: 1, steps: 0 }, { visitedCount: 2, steps: 0 }]);
  assert.deepEqual(comparisonSummary(comparison.results, keys), {
    title: "Neither search found a path",
    detail: "BFS visited 1 fewer cell than Bi-BFS on this maze.",
  });
});
