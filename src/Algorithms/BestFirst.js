import Heap from "heap";
import { neighbors, pathTo } from "./Grid.js";

// The heap selects the lowest score. Ties favor the route that has traveled farther.
export function comparePriority(a, b) {
  return a.priority - b.priority || b.cost - a.cost;
}

export function bestFirst(board, score, trace) {
  const frontier = new Heap(comparePriority);
  const parents = new Map([[board.start, null]]);
  const costs = new Map([[board.start, 0]]);
  const visited = new Set();
  frontier.push({ cell: board.start, priority: 0, cost: 0 });

  while (!frontier.empty()) {
    const { cell, cost, priority } = frontier.pop();

    // A shorter route may have replaced this heap entry since it was queued.
    if (visited.has(cell) || cost !== costs.get(cell)) continue;
    visited.add(cell);
    trace?.visit(cell, parents.get(cell), { priority });

    if (cell === board.finish) {
      return { visited: [...visited], path: pathTo(parents, cell) };
    }

    for (const next of neighbors(board, cell)) {
      const distance = cost + 1;

      if (visited.has(next) || distance >= (costs.get(next) ?? Infinity)) continue;

      // Keep the new cost and the step that led here together for path reconstruction.
      costs.set(next, distance);
      parents.set(next, cell);
      const nextPriority = score(next, distance);
      frontier.push({ cell: next, priority: nextPriority, cost: distance });
      trace?.enqueue(next, nextPriority);
    }
  }

  return { visited: [...visited], path: [] };
}
