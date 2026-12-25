import assert from "node:assert/strict";
import { test } from "node:test";
import { inspectVisit, traceSearch } from "../src/Algorithms/trace.js";
import { generateMaze } from "../src/Mazes/mazes.js";
import { cellName, columnName, createBoard, position } from "../src/PathfindingVisualizer/board.js";
import { frameAt, progressAt, stepTimeline } from "../src/PathfindingVisualizer/timeline.js";

const sample = generateMaze(createBoard(9, 17), "example");
const name = cell => cellName(cell, sample.cols);
const fork = { rows: 3, cols: 5, start: 7, finish: 5, walls: new Set() };

test("StepTrace_WhenBfsStarts_ShouldShowTheFirstVisit", () => {
  const trace = traceSearch(sample, "bfs");
  const first = inspectVisit(sample, trace, 0);
  assert.deepEqual([first.cell, first.parent, first.distance], [70, null, 0]);
  assert.equal(name(first.cell), "C5");
  assert.deepEqual(first.frontier.map(name), ["C4", "D5", "C6", "B5"]);
  assert.equal(first.next, 53);
  assert.deepEqual(trace.visited.slice(0, 5), [70, 53, 71, 87, 69]);
});

test("StepTrace_WhenBfsVisitsE3_ShouldExplainEachNeighbor", () => {
  const trace = traceSearch(sample, "bfs");
  const visit = inspectVisit(sample, trace, 22);
  assert.deepEqual([visit.cell, visit.parent, visit.distance, visit.next], [38, 37, 4, 34]);
  assert.equal(inspectVisit(sample, trace, 23).cell, 34);
  assert.deepEqual(visit.checks, [
    { cell: 21, state: "queued" },
    { cell: 39, state: "added" },
    { cell: 55, state: "wall" },
    { cell: 37, state: "visited" },
  ]);
  assert.deepEqual(visit.frontier.map(name), ["A3", "D8", "C9", "B8", "A7", "D1", "B1", "E2", "A2", "F3"]);
});

test("StepTrace_WhenSeeking_ShouldKeepTheCorrectPrefixAndRoute", () => {
  const trace = traceSearch(sample, "bfs");
  assert.equal(trace.visited.length, 123);
  assert.deepEqual(trace.visits.map(visit => visit.cell), trace.visited);
  assert.throws(() => inspectVisit(sample, trace, -1), RangeError);
  assert.throws(() => inspectVisit(sample, trace, 123), RangeError);

  // Resuming starts after the selected visit. Even at the goal the route still needs drawing.
  for (const [step, cell] of [[1, 70], [23, 38], [73, 77], [122, 66], [123, 82]]) {
    const timeline = stepTimeline(trace, step - 1);
    assert.equal(inspectVisit(sample, trace, step - 1).cell, cell);
    assert.equal(timeline.wave.from, step);
    assert.deepEqual(progressAt(trace, frameAt(timeline, timeline.offset)), { visitedCount: step, steps: 0 });
  }

  const resumed = stepTimeline(trace, 72);
  assert.equal(progressAt(trace, frameAt(resumed, resumed.offset + 57)).visitedCount, 73);
  assert.equal(progressAt(trace, frameAt(resumed, resumed.offset + 58)).visitedCount, 74);
  assert.deepEqual(progressAt(trace, frameAt(resumed, resumed.duration)), { visitedCount: 123, steps: 24 });
  assert.deepEqual(trace.path.map(name), [
    "C5", "C4", "C3", "D3", "E3", "F3", "G3", "H3", "H4", "H5", "H6", "H7", "I7",
    "J7", "J6", "J5", "J4", "K4", "L4", "L3", "M3", "N3", "O3", "O4", "O5",
  ]);
  assert.equal(trace.path.some(cell => sample.walls.has(cell)), false);
});

test("StepTrace_WhenTransposed_ShouldUseDisplayedCoordinatesAndDirections", () => {
  assert.deepEqual([0, 25, 26, 51, 52].map(columnName), ["A", "Z", "AA", "AZ", "BA"]);
  assert.deepEqual(position(77, 17, true), { row: 9, col: 4 });
  assert.equal(name(77), "J5");
  assert.equal(cellName(77, 17, true), "E10");

  const turned = inspectVisit(sample, traceSearch(sample, "bfs"), 22, true);
  assert.deepEqual(turned.checks.map(({ cell, state }) => [cellName(cell, 17, true), state]), [
    ["C4", "visited"], ["D5", "wall"], ["C6", "added"], ["B5", "queued"],
  ]);
  assert.equal(turned.next, 34);
});

test("StepTrace_WhenBoxedIn_ShouldEndAfterOneVisit", () => {
  const board = { rows: 3, cols: 3, start: 0, finish: 8, walls: new Set([1, 3]) };
  const trace = traceSearch(board, "bfs");
  const only = inspectVisit(board, trace, 0);
  assert.deepEqual(trace.visited, [0]);
  assert.deepEqual(trace.path, []);
  assert.equal(only.next, null);
  assert.deepEqual(only.frontier, []);
  assert.deepEqual(only.checks.map(check => check.state), ["edge", "wall", "wall", "edge"]);

  const atGoal = traceSearch({ ...board, finish: 0 }, "bfs");
  assert.deepEqual(atGoal.path, [0]);

  for (const result of [trace, atGoal]) {
    const frame = frameAt(stepTimeline(result, 0), 58);
    assert.equal(frame.active, false);
    assert.deepEqual(progressAt(result, frame), { visitedCount: 1, steps: 0 });
  }
});

test("StepTrace_WhenBranchesFork_ShouldDistinguishDepthFirstAndDeepening", () => {
  const dfs = traceSearch(fork, "dfs");
  assert.deepEqual(dfs.visited, [7, 6, 5]);
  assert.deepEqual(dfs.path, [7, 6, 5]);
  assert.deepEqual(inspectVisit(fork, dfs, 0).frontier, [6, 12, 8, 2]);
  const branch = inspectVisit(fork, dfs, 1);
  assert.deepEqual(branch.frontier, [5, 11, 1, 12, 8, 2]);
  assert.deepEqual(branch.checks[3], { cell: 5, state: "added" });

  const deepening = traceSearch(fork, "iddfs");
  assert.deepEqual(deepening.path, [7, 6, 5]);
  assert.deepEqual(deepening.visits.map(({ cell, limit }) => [cell, limit]), [
    [7, 0], [6, 1], [12, 1], [8, 1], [2, 1], [5, 2],
  ]);
  assert.deepEqual(inspectVisit(fork, deepening, 1).checks[3], { cell: 5, state: "unseen" });
  assert.deepEqual(inspectVisit(fork, deepening, 4).layer, [6, 12, 8, 2]);
  assert.deepEqual(inspectVisit(fork, deepening, 5).layer, [5]);
});

test("StepTrace_WhenDfsRequeuesACell_ShouldPromoteItsNewBranch", () => {
  const board = { rows: 3, cols: 3, start: 4, finish: 8, walls: new Set() };
  const trace = traceSearch(board, "dfs");
  const branch = inspectVisit(board, trace, 2);

  // Cell 7 was already on the stack when the search reached it again from 6.
  assert.deepEqual(branch.checks[1], { cell: 7, state: "updated" });
  assert.deepEqual(branch.frontier, [7, 0, 5, 1]);
  assert.equal(branch.next, 7);
  assert.equal(inspectVisit(board, trace, 3).parent, 6);
});

test("StepTrace_WhenPrioritiesDiffer_ShouldFollowTheSelectedScore", () => {
  // North (2) and west (6) both cost one move but have different distances to the goal.
  for (const [algorithm, north, west] of [
    ["astar",    4,            2],
    ["dijkstra", 1,            1],
    ["greedy",   Math.sqrt(5), 1],
  ]) {
    const trace = traceSearch(fork, algorithm);
    const first = inspectVisit(fork, trace, 0);
    assert.deepEqual(first.additions.filter(item => item.cell === 2 || item.cell === 6), [
      { cell: 2, cost: 1, priority: north },
      { cell: 6, cost: 1, priority: west },
    ], algorithm);

    if (algorithm === "dijkstra") {
      assert.deepEqual(new Set(trace.visited.slice(1, 5)), new Set([2, 8, 12, 6]));
    } else {
      assert.deepEqual(trace.visited, [7, 6, 5], algorithm);
    }

    // Among tied scores the displayed head must still be the actual next removal.
    assert.equal(first.frontier[0], trace.visited[1], algorithm);
    assert.equal(inspectVisit(fork, trace, 1).frontier[0], trace.visited[2], algorithm);
  }
});

test("StepTrace_WhenFrontsMeet_ShouldJoinBothSearchDirections", () => {
  const board = { rows: 1, cols: 5, start: 0, finish: 4, walls: new Set() };
  const trace = traceSearch(board, "bidirectional");
  assert.deepEqual(trace.visits.map(({ cell, parent, distance, side }) => [cell, parent, distance, side]), [
    [0, null, 0, "start"], [4, null, 0, "finish"], [1, 0, 1, "start"], [3, 4, 1, "finish"], [2, 1, 2, "start"],
  ]);
  assert.equal(inspectVisit(board, trace, 1).next, 1);
  assert.deepEqual(inspectVisit(board, trace, 2).layer, [1]);
  assert.deepEqual(inspectVisit(board, trace, 3).layer, [3]);
  const meeting = inspectVisit(board, trace, 4);
  assert.equal(meeting.next, null);
  assert.deepEqual(meeting.checks.map(check => check.state), ["edge", "finish", "edge", "start"]);
  assert.deepEqual(trace.path, [0, 1, 2, 3, 4]);
});

test("StepTrace_WhenFrontsJoinAnEarlierCell_ShouldNotRepeatTheVisit", () => {
  const board = { rows: 2, cols: 3, start: 0, finish: 2, walls: new Set() };
  const trace = traceSearch(board, "bidirectional");
  const order = [0, 2, 1, 3, 5];
  assert.deepEqual(trace.visited, order);
  assert.deepEqual(trace.visits.map(visit => visit.cell), order);
  assert.deepEqual(trace.path, [0, 1, 2]);

  // The finish side discovers 5 before it sees that 1 is already on the start side.
  const last = inspectVisit(board, trace, 4);
  assert.equal(last.cell, 5);
  assert.equal(last.meeting, 1);
  assert.equal(last.next, null);
  assert.equal(inspectVisit(board, trace, 2).meeting, undefined);
});
