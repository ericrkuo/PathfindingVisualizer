import { neighbors, pathTo } from "./Grid.js";

export function depthFirst(board, trace) {
  const stack = [{ cell: board.start, parent: null }];
  const parents = new Map();

  while (stack.length) {
    // The newest branch runs first. Older forks wait on the stack until we backtrack.
    const { cell, parent } = stack.pop();

    // Several branches can lead here. Keep the first one we actually explored.
    if (parents.has(cell)) continue;
    parents.set(cell, parent);
    trace?.visit(cell, parent);

    if (cell === board.finish) {
      return { visited: [...parents.keys()], path: pathTo(parents, cell) };
    }

    for (const next of neighbors(board, cell)) {
      if (parents.has(next)) continue;
      stack.push({ cell: next, parent: cell });
      trace?.enqueue(next);
    }
  }

  return { visited: [...parents.keys()], path: [] };
}
