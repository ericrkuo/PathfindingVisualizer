import { neighbors, pathTo } from "./Grid.js";

export function bidirectional(board, trace) {
  const { start, finish } = board;
  trace?.visit(start, null, { side: "start" });

  if (start === finish) return { visited: [start], path: [start] };

  trace?.visit(finish, null, { side: "finish" });

  // Each side records a trail back to its own endpoint.
  const fromStart = new Map([[start, null]]);
  const fromFinish = new Map([[finish, null]]);
  const visited = new Set([start, finish]);
  let front = { layer: [start], parents: fromStart };
  let back = { layer: [finish], parents: fromFinish };

  // Alternate whole distance layers so the first meeting gives a shortest path.
  while (front.layer.length && back.layer.length) {
    const layer = [];

    for (const cell of front.layer) {
      for (const next of neighbors(board, cell)) {
        if (front.parents.has(next)) continue;
        front.parents.set(next, cell);

        if (back.parents.has(next)) {
          // Reverse the finish trail and include the meeting cell only once.
          const first = pathTo(fromStart, next);
          const second = pathTo(fromFinish, next).reverse();
          trace?.meet(next);
          return { visited: [...visited], path: first.concat(second.slice(1)) };
        }

        visited.add(next);
        trace?.visit(next, cell, { side: front.parents === fromStart ? "start" : "finish" });
        layer.push(next);
      }
    }

    front.layer = layer;
    [front, back] = [back, front];
  }

  return { visited: [...visited], path: [] };
}
