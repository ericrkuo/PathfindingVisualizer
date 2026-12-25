import { neighbors, pathTo } from "./Grid.js";

export function breadthFirst(board, trace) {
  const queue = [board.start];
  const parents = new Map([[board.start, null]]);

  // Adding neighbors at the back keeps every distance layer ahead of the next.
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    trace?.visit(cell, parents.get(cell));

    if (cell === board.finish) {
      // Cells waiting behind the finish have not been explored yet.
      return { visited: queue.slice(0, head + 1), path: pathTo(parents, cell) };
    }

    for (const next of neighbors(board, cell)) {
      // Every move costs one, so the first route to each neighbor is already shortest.
      if (parents.has(next)) continue;
      parents.set(next, cell);
      queue.push(next);
      trace?.enqueue(next);
    }
  }

  return { visited: queue, path: [] };
}
