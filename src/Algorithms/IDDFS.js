import { neighbors, pathTo } from "./Grid.js";

export function iterativeDeepening(board, trace) {
  const size = board.rows * board.cols;
  const adjacent = Array.from({ length: size }, (_, cell) => neighbors(board, cell));
  const exploredDepth = new Int32Array(size).fill(-1);
  const parents = new Map();

  // Raising the limit one step at a time makes the first successful depth the shortest distance.
  for (let limit = 0; limit < size; limit++) {
    const previousSize = parents.size;
    const stack = [{ cell: board.start, parent: null, remaining: limit }];

    while (stack.length) {
      const { cell, parent, remaining } = stack.pop();

      // Revisit only when this route lets us search farther from the same cell.
      if (exploredDepth[cell] >= remaining) continue;
      exploredDepth[cell] = remaining;

      // Playback counts a cell once, even if a deeper pass explores it again.
      if (trace && !parents.has(cell)) trace.visit(cell, parent, { limit });
      parents.set(cell, parent);

      if (cell === board.finish) {
        return { visited: [...parents.keys()], path: pathTo(parents, cell) };
      }

      if (remaining > 0) {
        for (const next of adjacent[cell]) {
          if (exploredDepth[next] < remaining - 1) {
            stack.push({ cell: next, parent: cell, remaining: remaining - 1 });
          }
        }
      }
    }

    // A deeper route would have to pass through a new cell at this depth.
    if (parents.size === previousSize) break;
  }

  return { visited: [...parents.keys()], path: [] };
}
