import { connect } from "./connect.js";
import * as generators from "./generators.js";

export const mazeNames = {
  example: "Sample maze",
  recursive: "Recursive division",
  scatter: "Scatter",
  vertical: "Vertical maze",
  horizontal: "Horizontal maze",
  winding: "Winding maze",
  braided: "Braided maze",
  dungeon: "Dungeon",
  coral: "Coral",
  mirrored: "Mirror maze",
  diagonals: "Diagonals",
  trap: "A* trap",
  empty: "Empty grid",
  custom: "Custom grid",
};

export function transposeMaze(board) {
  const { rows, cols, start, finish, walls, maze } = board;
  const transpose = cell => (cell % cols) * rows + Math.floor(cell / cols);
  return {
    rows: cols,
    cols: rows,
    start: transpose(start),
    finish: transpose(finish),
    walls: new Set(Array.from(walls, transpose)),
    maze: maze === "horizontal" ? "vertical" : maze === "vertical" ? "horizontal" : maze,
  };
}

export function generateMaze(board, maze, random = Math.random) {
  const { rows, cols, start, finish } = board;
  const walls = new Set();

  switch (maze) {
    case "empty":
      break;
    case "example":
      sample(rows, cols, walls);
      break;
    case "scatter":
      for (let cell = 0; cell < rows * cols; cell++) {
        if (random() < 1 / 6) walls.add(cell);
      }
      break;
    case "recursive":
    case "vertical":
    case "horizontal":
      divide(board, walls, maze, random);
      break;
    default:
      if (!generators[maze]) throw new Error(`Unknown maze: ${maze}`);
      generators[maze](board, walls, random);
      connect({ ...board, walls });
  }

  walls.delete(start);
  walls.delete(finish);
  return { ...board, walls, maze };
}

function sample(rows, cols, walls) {
  const horizontal = cols >= rows;
  const width = Math.max(rows, cols);
  const height = Math.min(rows, cols);
  const cell = (x, y) => horizontal ? y * cols + x : x * cols + y;

  function block(x1, y1, x2, y2) {
    const right = Math.round(x2 * (width - 1));
    const bottom = Math.round(y2 * (height - 1));

    for (let x = Math.round(x1 * (width - 1)); x <= right; x++) {
      for (let y = Math.round(y1 * (height - 1)); y <= bottom; y++) {
        walls.add(cell(x, y));
      }
    }
  }

  block(0.28, 0.34, 0.28, 1);
  block(0.5, 0, 0.5, 0.64);
  block(0.72, 0.36, 0.72, 0.9);

  if (width >= 15 && height >= 9) {
    block(0.16, 0.73, 0.28, 0.73);
    block(0.5, 0.22, 0.61, 0.22);
    block(0.72, 0.63, 0.83, 0.63);
  }

  if (width >= 25 && height >= 13) {
    block(0.06, 0.17, 0.16, 0.17);
    block(0.39, 0.44, 0.39, 0.57);
    block(0.58, 0.84, 0.65, 0.84);
    block(0.85, 0.15, 0.85, 0.3);
    block(0.85, 0.15, 0.92, 0.15);
  }
}

function divide({ rows, cols, start, finish }, walls, maze, random) {
  const pick = (first, last) => first + 2 * Math.floor(random() * (1 + Math.floor((last - first) / 2)));

  function split(left, top, right, bottom, direction) {
    if (right - left < 2 || bottom - top < 2) return;

    // Walls occupy odd coordinates and openings even ones, so later cuts cannot seal an opening.
    if (direction === "vertical" || (direction === "recursive" && right - left >= bottom - top)) {
      const x = pick(left + 1, right - 1);
      const gap = pick(top, bottom);

      for (let y = top; y <= bottom; y++) {
        if (y !== gap) walls.add(y * cols + x);
      }

      // The original vertical preset keeps cutting left before sizing the right chamber.
      split(left, top, x - 1, bottom, maze);
      split(x + 1, top, right, bottom, maze === "horizontal" ? "horizontal" : "recursive");
    } else {
      const y = pick(top + 1, bottom - 1);
      const gap = pick(left, right);

      for (let x = left; x <= right; x++) {
        if (x !== gap) walls.add(y * cols + x);
      }

      const next = maze === "vertical" ? "vertical" : "recursive";
      split(left, top, right, y - 1, next);
      split(left, y + 1, right, bottom, next);
    }
  }

  // Set insertion order is the drawing order. Recursive division always opens with a horizontal sweep.
  split(0, 0, cols - 1, rows - 1, maze === "vertical" ? "vertical" : "horizontal");

  // A marker on a crossing can have four walls around it. Open one step to the adjacent corridor.
  for (const cell of [start, finish]) {
    if ([cell - 1, cell + 1, cell - cols, cell + cols].every(next => walls.has(next))) {
      walls.delete(cell - 1);
    }
  }
}
