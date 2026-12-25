import { bestFirst } from "./BestFirst.js";

export function dijkstra(board, trace) {
  // Rank routes by cost so far, without guessing how far the finish is.
  // With nonnegative costs, no later route can improve a cell once we visit it.
  return bestFirst(board, (_, cost) => cost, trace);
}
