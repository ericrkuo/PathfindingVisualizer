import { adjacentCells } from "../Algorithms/Grid.js";

// Patterns such as coral can seal off part of the board. Open short gaps until the start reaches it all.
export function connect(board) {
  const { start, finish, walls } = board;
  const parents = new Map([[start, null]]);
  const open = [start];
  const blocked = [];
  let nextBlocked = 0;

  walls.delete(start);
  walls.delete(finish);

  // Explore all the open space first, then look behind the nearest wall.
  while (open.length || nextBlocked < blocked.length) {
    const cell = open.length ? open.pop() : blocked[nextBlocked++];

    for (const next of adjacentCells(board, cell)) {
      if (next === null || parents.has(next)) continue;
      parents.set(next, cell);

      if (walls.has(next)) {
        blocked.push(next);
        continue;
      }

      // Reaching open space from a wall means it was sealed. Open the walls crossed to get here.
      for (let wall = cell; walls.has(wall); wall = parents.get(wall)) walls.delete(wall);
      open.push(next);
    }
  }
}
