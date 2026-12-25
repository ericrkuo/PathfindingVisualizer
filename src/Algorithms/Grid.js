export function adjacentCells({ cols, rows }, cell) {
  const col = cell % cols;

  // Cells are numbered across rows. Check the column to avoid wrapping around an edge.
  return [
    cell >= cols ? cell - cols : null,
    col < cols - 1 ? cell + 1 : null,
    cell < (rows - 1) * cols ? cell + cols : null,
    col > 0 ? cell - 1 : null,
  ];
}

export function neighbors(board, cell) {
  return adjacentCells(board, cell).filter(next => next !== null && !board.walls.has(next));
}

export function pathTo(parents, cell) {
  const path = [];

  // Parent links point backward. Follow them to the root, then reverse the trail.
  while (cell !== null) {
    path.push(cell);
    cell = parents.get(cell);
  }

  return path.reverse();
}
