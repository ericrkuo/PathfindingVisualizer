import assert from "node:assert/strict";
import { test } from "node:test";
import { breadthFirst } from "../src/Algorithms/search.js";
import { generateMaze } from "../src/Mazes/mazes.js";
import { createBoard } from "../src/PathfindingVisualizer/board.js";

test("GenerateMaze_WhenDividing_ShouldDrawEachCutBeforeItsChildren", () => {
  const board = { ...createBoard(5, 9), start: 0, finish: 44 };

  // The first gap is at the near edge. Each group is one uninterrupted divider.
  for (const [mode, cuts] of [
    ["recursive",  [[10, 11, 12, 13, 14, 15, 16, 17], [28, 37], [30, 39], [32, 41], [34, 43]]],
    ["horizontal", [[10, 11, 12, 13, 14, 15, 16, 17], [28, 37], [30, 31, 32, 33, 34, 35]]],
    ["vertical",   [[10, 19, 28, 37], [12, 21, 30, 39], [14, 23, 32, 41], [16, 17], [34, 43]]],
  ]) {
    const maze = generateMaze(board, mode, () => 0);
    assert.equal(maze.maze, mode);
    assert.deepEqual([...maze.walls], cuts.flat(), mode);
  }
});

test("GenerateMaze_WhenMarkersCross_ShouldOpenExits", () => {
  // These cuts and alternating gaps put both markers at four-wall intersections.
  const rolls = [0.4, 0, 0.2, 0.9];
  let i = 0;
  const board = { ...createBoard(9, 13), start: 48, finish: 68 };
  const maze = generateMaze(board, "recursive", () => rolls[i++ % rolls.length]);

  for (const marker of [48, 68]) {
    assert.equal(maze.walls.has(marker), false);
    const neighbors = [marker - 1, marker + 1, marker - 13, marker + 13];
    assert.deepEqual(neighbors.filter(cell => !maze.walls.has(cell)), [marker - 1]);
  }
  const { path } = breadthFirst(maze);
  assert.equal(path[0], 48);
  assert.equal(path.at(-1), 68);
});

test("GenerateMaze_WhenScattering_ShouldSpareMarkers", () => {
  const board = createBoard(5, 9);
  const rolls = new Map([[0, 0.16], [1, 1 / 6], [19, 0], [25, 0], [44, 0.1]]);
  let cell = 0;
  const maze = generateMaze(board, "scatter", () => rolls.get(cell++) ?? 0.5);
  assert.deepEqual(maze.walls, new Set([0, 44]));
});

test("GenerateMaze_WhenSampling_ShouldFitGrid", () => {
  for (const [rows, cols, wall, gap] of [
    [ 5,  9, 11,  2],
    [ 9, 15, 92, 77],
    [15,  9, 24, 23],
    [13, 25, 51, 26],
  ]) {
    const board = createBoard(rows, cols);
    const sample = generateMaze(board, "example");
    assert.equal(sample.walls.has(wall), true, `${rows}x${cols} wall`);
    assert.equal(sample.walls.has(gap), false, `${rows}x${cols} gap`);
    assert.equal(breadthFirst(sample).path.at(-1), board.finish, `${rows}x${cols} route`);
  }
});

test("GenerateMaze_WhenCleared_ShouldKeepMarkers", () => {
  const board = { ...createBoard(5, 9), start: 3, finish: 41, walls: new Set([8, 17]), maze: "custom" };
  const cleared = generateMaze(board, "empty");
  assert.deepEqual([cleared.start, cleared.finish, cleared.maze], [3, 41, "empty"]);
  assert.deepEqual(cleared.walls, new Set());
  assert.deepEqual(board.walls, new Set([8, 17]));
});

test("GenerateMaze_WhenUnknown_ShouldThrow", () => {
  assert.throws(() => generateMaze(createBoard(5, 9), "custom"), /Unknown maze: custom/);
});
