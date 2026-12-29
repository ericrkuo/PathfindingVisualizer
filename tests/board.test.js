import assert from "node:assert/strict";
import { test } from "node:test";
import { createBoard, editBoard, gridSize, strokeCells } from "../src/PathfindingVisualizer/board.js";

test("GridSize_WhenResized_ShouldClampOddCounts", () => {
  assert.deepEqual(gridSize(0, 0), { cols: 9, rows: 5 });
  assert.deepEqual(gridSize(359, 600), { cols: 11, rows: 19 });
  assert.deepEqual(gridSize(360, 600), { cols: 13, rows: 21 });
  assert.deepEqual(gridSize(361, 600), { cols: 13, rows: 21 });
  assert.deepEqual(gridSize(600, 360), { cols: 21, rows: 13 });
  assert.deepEqual(gridSize(1920, 1200), { cols: 59, rows: 39 });
});

test("GridSize_WhenCellsShrink_ShouldFitMore", () => {
  // Safari on an iPhone leaves about this much room for the board in Single, then in Compare.
  assert.deepEqual(gridSize(351, 250), { cols: 13, rows: 9 });
  assert.deepEqual(gridSize(351, 250, 18), { cols: 19, rows: 13 });
  assert.deepEqual(gridSize(351, 103, 14), { cols: 23, rows: 7 });
});

test("CreateBoard_WhenRotated_ShouldUseLongAxis", () => {
  const wide = createBoard(9, 15);
  const tall = createBoard(15, 9);
  const square = createBoard(9, 9);
  assert.deepEqual([wide.start, wide.finish], [62, 72]);
  assert.deepEqual([tall.start, tall.finish], [22, 112]);
  assert.deepEqual([square.start, square.finish], [37, 43]);
  assert.equal(wide.maze, "empty");
  assert.notEqual(wide.walls, tall.walls);
});

test("StrokeCells_WhenTapped_ShouldPaintOnce", () => {
  assert.deepEqual(strokeCells(17, 17, 9), [17]);
});

test("StrokeCells_WhenSwiping_ShouldBridgeGaps", () => {
  // Consecutive ids at opposite ends of two rows are a whole swipe apart.
  assert.deepEqual(strokeCells(8, 9, 9), [8, 7, 6, 5, 13, 12, 11, 10, 9]);
  assert.deepEqual(strokeCells(38, 0, 9), [38, 29, 19, 10, 0]);
});

test("EditBoard_WhenPainting_ShouldProtectMarkers", () => {
  const original = createBoard(5, 9);
  const drawn = editBoard(original, "draw", strokeCells(18, 26, 9));
  const erased = editBoard(drawn, "erase", strokeCells(23, 20, 9));

  assert.deepEqual(original.walls, new Set());
  assert.deepEqual(drawn.walls, new Set([18, 20, 21, 22, 23, 24, 26]));
  assert.deepEqual(erased.walls, new Set([18, 24, 26]));
  assert.deepEqual([erased.start, erased.finish], [19, 25]);
  assert.equal(drawn.maze, "custom");
});

test("EditBoard_WhenUnchanged_ShouldKeepBoard", () => {
  const board = editBoard(createBoard(5, 9), "draw", [20]);
  assert.equal(editBoard(board, "draw", [19, 20, 20, 25]), board);
  assert.equal(editBoard(board, "erase", [21, 22]), board);
  assert.deepEqual(board.walls, new Set([20]));
});

test("EditBoard_WhenDragging_ShouldMoveOneMarker", () => {
  const board = createBoard(5, 9);
  const moved = editBoard(board, "start", [19, 20, 21]);
  const result = editBoard(moved, "finish", [25, 24, 23]);

  assert.deepEqual([board.start, board.finish, board.maze], [19, 25, "empty"]);
  assert.deepEqual([moved.start, moved.finish, moved.maze], [21, 25, "custom"]);
  assert.deepEqual([result.start, result.finish], [21, 23]);
});

test("EditBoard_WhenOccupied_ShouldRejectMove", () => {
  const board = editBoard(createBoard(5, 9), "draw", [20]);
  assert.equal(editBoard(board, "start", [19]), board);
  assert.equal(editBoard(board, "start", [21, 20]), board);
  assert.equal(editBoard(board, "finish", [19]), board);
  assert.equal(editBoard(board, "start", [25]), board);
  assert.deepEqual([board.start, board.finish], [19, 25]);
  assert.deepEqual(board.walls, new Set([20]));
});

test("EditBoard_WhenToolUnknown_ShouldThrow", () => {
  assert.throws(() => editBoard(createBoard(5, 9), "fill", [20]), /Unknown tool: fill/);
});
