import { bestFirst } from "./BestFirst.js";

export function greedyBestFirst(board, trace) {
  const { cols, finish } = board;

  // Prefer the smallest straight-line distance to the finish.
  // Ignoring steps already taken can make a long detour look promising.
  const score = cell => Math.hypot(
    (cell % cols) - (finish % cols),
    Math.floor(cell / cols) - Math.floor(finish / cols),
  );
  return bestFirst(board, score, trace);
}
