export function gridSize(width, height, cellSize = 30) {
  // Odd dimensions leave a corridor on both sides of each maze divider.
  const oddCount = (length, size) => 2 * Math.floor(length / (2 * size)) + 1;
  const shorter = Math.min(width, height);
  const size = shorter > 0 ? shorter / Math.max(5, oddCount(shorter, cellSize)) : cellSize;
  return {
    cols: Math.min(59, Math.max(9, oddCount(width, size))),
    rows: Math.min(39, Math.max(5, oddCount(height, size))),
  };
}

export function createBoard(rows, cols) {
  const horizontal = cols >= rows;
  const inset = Math.max(1, Math.round(Math.max(cols, rows) / 9));
  const start = horizontal
    ? Math.floor(rows / 2) * cols + inset
    : inset * cols + Math.floor(cols / 2);
  return {
    rows,
    cols,
    start,
    finish: rows * cols - start - 1,
    walls: new Set(),
    maze: "empty",
  };
}

export function position(cell, cols, transpose) {
  const row = Math.floor(cell / cols);
  const col = cell % cols;
  return transpose ? { row: col, col: row } : { row, col };
}

export function columnName(col) {
  let label = "";

  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    label = String.fromCharCode(65 + (n - 1) % 26) + label;
  }

  return label;
}

export function cellName(cell, cols, transpose) {
  const positionOnGrid = position(cell, cols, transpose);
  return `${columnName(positionOnGrid.col)}${positionOnGrid.row + 1}`;
}

export function editBoard(board, tool, cells) {
  if (tool === "start" || tool === "finish") {
    const cell = cells.at(-1);

    if (cell === board.start || cell === board.finish || board.walls.has(cell)) return board;
    return { ...board, [tool]: cell, maze: "custom" };
  }

  if (tool !== "draw" && tool !== "erase") throw new Error(`Unknown tool: ${tool}`);

  const walls = new Set(board.walls);

  for (const cell of cells) {
    if (cell === board.start || cell === board.finish) continue;

    if (tool === "draw") walls.add(cell);
    else walls.delete(cell);
  }

  if (walls.size === board.walls.size) return board;
  return { ...board, walls, maze: "custom" };
}

// Fast swipes can cross several cells between pointer events.
export function strokeCells(from, to, cols) {
  const x = from % cols;
  const y = Math.floor(from / cols);
  const dx = to % cols - x;
  const dy = Math.floor(to / cols) - y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  const cells = [from];

  for (let i = 1; i <= steps; i++) {
    cells.push(Math.round(y + dy * i / steps) * cols + Math.round(x + dx * i / steps));
  }

  return cells;
}
