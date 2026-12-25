import { bestFirst } from "./BestFirst.js";

export function aStar(board, trace) {
  const { cols, finish } = board;

  // Add the steps taken to the horizontal and vertical steps still needed.
  // Ignoring walls can underestimate the remaining distance, but never overestimate it.
  const score = (cell, cost) => cost
    + Math.abs((cell % cols) - (finish % cols))
    + Math.abs(Math.floor(cell / cols) - Math.floor(finish / cols));
  return bestFirst(board, score, trace);
}
