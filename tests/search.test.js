import assert from "node:assert/strict";
import { test } from "node:test";
import { algorithms } from "../src/Algorithms/catalog.js";
import {
  aStar, bidirectional, breadthFirst, depthFirst, dijkstra, greedyBestFirst, iterativeDeepening,
} from "../src/Algorithms/search.js";

// Keep the expected shortest-path guarantees independent of the UI catalog.
const searches = [
  ["astar",         aStar,              true],
  ["dijkstra",      dijkstra,           true],
  ["bfs",           breadthFirst,       true],
  ["dfs",           depthFirst,         false],
  ["iddfs",         iterativeDeepening, true],
  ["greedy",        greedyBestFirst,    false],
  ["bidirectional", bidirectional,      true],
];

test("Catalog_WhenSelected_ShouldMatchSearch", () => {
  for (const [id, run, optimal] of searches) {
    assert.equal(algorithms[id].run, run, id);
    assert.equal(algorithms[id].optimal, optimal, id);
  }
});

// The barrier bends left above the start. Going over it costs 6 + 4 moves,
// while the tempting lower opening costs at least 6 + 6.
const detour = {
  rows: 7, cols: 7, start: 14, finish: 20, walls: new Set([8, 9, 10, 17, 24, 31]),
};

test("Search_WhenDetoured_ShouldUseOpenSteps", () => {
  for (const [id, run, optimal] of searches) {
    const board = { ...detour, walls: new Set(detour.walls) };
    const { visited, path } = run(board);
    assert.deepEqual(board, detour, id);
    const seen = new Set(visited);
    assert.equal(seen.size, visited.length, id);

    for (const cell of seen) {
      assert.ok(Number.isInteger(cell) && cell >= 0 && cell < 49 && !detour.walls.has(cell),
        `${id} visited ${cell}`);
    }

    assert.equal(path[0], 14, id);
    assert.equal(path.at(-1), 20, id);
    assert.equal(new Set(path).size, path.length, id);
    if (optimal) assert.equal(path.length - 1, 10, id);

    for (const [i, cell] of path.entries()) {
      assert.ok(seen.has(cell), `${id} missed ${cell}`);
      if (!i) continue;
      const previous = path[i - 1];
      const dx = Math.abs(cell % 7 - previous % 7);
      const dy = Math.abs(Math.floor(cell / 7) - Math.floor(previous / 7));
      assert.equal(dx + dy, 1, `${id}: ${previous} to ${cell}`);
    }
  }
});

test("BestFirst_WhenCostsDiffer_ShouldHonorPriority", () => {
  assert.deepEqual(new Set(dijkstra(detour).visited.slice(1, 4)), new Set([7, 15, 21]));
  assert.deepEqual(aStar(detour).visited.slice(0, 3), [14, 15, 16]);
  assert.deepEqual(greedyBestFirst(detour).visited.slice(0, 5), [14, 15, 16, 23, 30]);
});

test("Search_WhenSplit_ShouldReturnNoPath", () => {
  const board = { rows: 3, cols: 5, start: 5, finish: 9, walls: new Set([2, 7, 12]) };
  const left = [0, 1, 5, 6, 10, 11];
  const right = [3, 4, 8, 9, 13, 14];

  for (const [id, run] of searches) {
    const { path, visited } = run(board);
    assert.deepEqual(path, [], id);
    const reachable = run === bidirectional ? [...left, ...right] : left;
    assert.deepEqual(new Set(visited), new Set(reachable), id);
  }
});

test("Search_WhenAdjacent_ShouldLinkEndpoints", () => {
  const board = { rows: 3, cols: 3, start: 0, finish: 1, walls: new Set([3]) };

  for (const [id, run] of searches) {
    assert.deepEqual(run(board), { visited: [0, 1], path: [0, 1] }, id);
  }
});

test("Search_WhenStartIsGoal_ShouldStayPut", () => {
  const board = { rows: 3, cols: 3, start: 4, finish: 4, walls: new Set() };

  for (const [id, run] of searches) {
    assert.deepEqual(run(board), { visited: [4], path: [4] }, id);
  }
});

const fork = { rows: 3, cols: 5, start: 7, finish: 5, walls: new Set() };

test("DepthFirst_WhenGoalFound_ShouldDropPendingBranches", () => {
  assert.deepEqual(depthFirst(fork), { visited: [7, 6, 5], path: [7, 6, 5] });
});

test("IterativeDeepening_WhenGoalFound_ShouldStopAtDepth", () => {
  // All four neighbors appear at depth one; only the goal is new at depth two.
  const { visited, path } = iterativeDeepening(fork);
  assert.deepEqual(visited, [7, 6, 12, 8, 2, 5]);
  assert.deepEqual(path, [7, 6, 5]);
});

test("Search_WhenRerun_ShouldIsolateResults", () => {
  const board = { rows: 3, cols: 3, start: 3, finish: 5 };

  for (const [id, run] of searches) {
    const upper = run({ ...board, walls: new Set([4, 6, 7, 8]) });
    const lower = run({ ...board, walls: new Set([0, 1, 2, 4]) });
    assert.deepEqual(upper.path, [3, 0, 1, 2, 5], id);
    assert.deepEqual(lower.path, [3, 6, 7, 8, 5], id);
    assert.deepEqual(new Set(upper.visited), new Set([0, 1, 2, 3, 5]), id);
    assert.deepEqual(new Set(lower.visited), new Set([3, 5, 6, 7, 8]), id);
  }
});

// Flood one distance layer at a time, without the app's neighbor or path helpers.
function referenceDistance({ rows, cols, start, finish, walls }) {
  const seen = new Set(walls);
  seen.add(start);
  let layer = [start];

  for (let distance = 0; layer.length; distance++) {
    const next = [];

    for (const cell of layer) {
      if (cell === finish) return distance;
      const row = Math.floor(cell / cols);
      const col = cell % cols;

      for (const [r, c] of [[row, col - 1], [row, col + 1], [row - 1, col], [row + 1, col]]) {
        if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
        const neighbor = r * cols + c;

        if (seen.has(neighbor)) continue;
        seen.add(neighbor);
        next.push(neighbor);
      }
    }

    layer = next;
  }

  return -1;
}

function checkSearches(board, label) {
  const { rows, cols, start, finish, walls } = board;
  const distance = referenceDistance(board);

  for (const [id, run, optimal] of searches) {
    const context = `${id}, ${label}`;
    const { path } = run({ ...board, walls: new Set(walls) });

    if (distance === -1) {
      assert.deepEqual(path, [], context);
      continue;
    }

    assert.equal(path[0], start, context);
    assert.equal(path.at(-1), finish, context);
    assert.equal(new Set(path).size, path.length, context);

    if (optimal) assert.equal(path.length - 1, distance, context);

    for (const [index, cell] of path.entries()) {
      assert.ok(Number.isInteger(cell) && cell >= 0 && cell < rows * cols, `${context}: invalid cell ${cell}`);
      assert.equal(walls.has(cell), false, `${context}: wall at ${cell}`);

      if (index === 0) continue;
      const previous = path[index - 1];
      const dx = Math.abs(cell % cols - previous % cols);
      const dy = Math.abs(Math.floor(cell / cols) - Math.floor(previous / cols));
      assert.equal(dx + dy, 1, `${context}: ${previous} to ${cell}`);
    }
  }

  return distance;
}

test("Search_WhenAllThreeByThreeMasksAreTried_ShouldMatchReference", () => {
  let reachable = 0;

  for (let mask = 0; mask < 128; mask++) {
    const walls = new Set();

    for (let cell = 1; cell <= 7; cell++) {
      if (mask & (1 << (cell - 1))) walls.add(cell);
    }

    const distance = checkSearches({ rows: 3, cols: 3, start: 0, finish: 8, walls }, `mask ${mask}`);

    if (distance !== -1) reachable++;
  }

  assert.equal(reachable, 51);
});

test("Search_WhenMazesAreSeeded_ShouldMatchReference", () => {
  for (let seed = 1; seed <= 512; seed++) {
    let state = Math.imul(seed, 0x9e3779b9);
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    const rows = 2 + Math.floor(random() * 12);
    const cols = 2 + Math.floor(random() * 12);
    const size = rows * cols;
    const start = Math.floor(random() * size);
    const finish = (start + 1 + Math.floor(random() * (size - 1))) % size;
    const density = [0.15, 0.3, 0.45, 0.6][seed % 4];
    const walls = new Set();

    for (let cell = 0; cell < size; cell++) {
      if (cell !== start && cell !== finish && random() < density) walls.add(cell);
    }

    checkSearches({ rows, cols, start, finish, walls }, `seed ${seed}`);
  }
});

test("Search_WhenEndpointsLieOnEdges_ShouldNotWrapOrSkipCells", () => {
  for (const [rows, cols, start, finish, walls, distance] of [
    [1, 1, 0, 0, [], 0],
    [1, 5, 4, 0, [], 4],
    [5, 1, 4, 0, [], 4],
    [1, 5, 0, 4, [2], -1],
    [5, 1, 0, 4, [2], -1],
    [2, 3, 2, 3, [], 3],
    [2, 3, 2, 3, [1, 4], -1],
  ]) {
    const board = { rows, cols, start, finish, walls: new Set(walls) };
    assert.equal(checkSearches(board, `${rows}x${cols}, walls ${walls}`), distance);
  }
});
