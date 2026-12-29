import { adjacentCells, neighbors } from "../Algorithms/Grid.js";
import { aStar } from "../Algorithms/search.js";
import { connect } from "./connect.js";

// Each generator adds walls in the order they should be drawn.
// generateMaze then clears the markers and connects anything the pattern sealed off.

const pick = (items, random) => items[Math.floor(random() * items.length)];
const allCells = ({ rows, cols }) => Array.from({ length: rows * cols }, (_, cell) => cell);

// The square of cells centered on this one, cropped at the edges of the board.
function square({ rows, cols }, cell, reach = 1) {
  const x = cell % cols;
  const y = Math.floor(cell / cols);
  const cells = [];

  for (let row = Math.max(0, y - reach); row <= Math.min(rows - 1, y + reach); row++) {
    for (let col = Math.max(0, x - reach); col <= Math.min(cols - 1, x + reach); col++) {
      cells.push(row * cols + col);
    }
  }

  return cells;
}

// A recursive backtracker: dig from room to room, and back up only when every room nearby is open.
// Rooms sit on even coordinates, which leaves space for a wall between any two.
function dig(board, from, open, random) {
  const trail = [from];
  open.add(from);

  while (trail.length) {
    const room = trail.at(-1);
    const across = side => 2 * side - room;
    const sides = adjacentCells(board, room).filter(side => side !== null && !open.has(across(side)));

    if (!sides.length) {
      trail.pop();
      continue;
    }

    const side = pick(sides, random);
    open.add(side).add(across(side));
    trail.push(across(side));
  }
}

// Begin at the room beside the start marker, so the walls spread out from there.
function digFromStart(board, random) {
  const { cols, start } = board;
  const open = new Set();
  const oddCol = start % cols % 2;
  const oddRow = Math.floor(start / cols) % 2;
  dig(board, start - oddCol - oddRow * cols, open, random);
  return open;
}

// Walls close in behind the digger. Solid rock beside no corridor comes last.
function enclose(board, open, walls) {
  for (const cell of open) {
    for (const next of square(board, cell)) {
      if (!open.has(next)) walls.add(next);
    }
  }

  for (const cell of allCells(board)) {
    if (!open.has(cell)) walls.add(cell);
  }
}

// Draw every clump of walls outward from one of its cells, all clumps at once.
function grow(board, shape, walls, random) {
  const seen = new Set();

  function spread(reached) {
    // Iterating a set also visits the cells added along the way.
    for (const cell of reached) {
      for (const next of square(board, cell)) {
        if (shape.has(next)) reached.add(next);
      }
    }

    return reached;
  }

  for (const cell of shape) {
    if (seen.has(cell)) continue;

    const clump = spread(new Set([cell]));
    clump.forEach(next => seen.add(next));
    walls.add(pick([...clump], random));
  }

  spread(walls);
}

// Digging as far as possible before backing up makes long corridors with few dead ends.
export function winding(board, walls, random) {
  enclose(board, digFromStart(board, random), walls);
}

// Open every dead end of a winding maze. The loops leave more than one route, so searches can disagree.
export function braided(board, walls, random) {
  const open = digFromStart(board, random);

  for (const cell of open) {
    const sides = adjacentCells(board, cell).filter(side => side !== null);
    const closed = sides.filter(side => !open.has(side));

    if (sides.length - closed.length === 1) open.add(pick(closed, random));
  }

  enclose(board, open, walls);
}

// Scatter rooms, wind corridors through the space between them, then fill in the dead ends.
export function dungeon(board, walls, random) {
  const { rows, cols, start, finish } = board;
  const open = new Set();
  const doors = [];

  // Odd sizes on even coordinates always leave a wall between two rooms.
  const size = limit => 3 + 2 * Math.floor(random() * Math.min(4, (limit - 1) / 6));
  const offset = space => 2 * Math.floor(random() * (space / 2 + 1));

  for (let attempt = 0; attempt < rows * cols / 10; attempt++) {
    const width = size(cols);
    const height = size(rows);
    const corner = offset(rows - height) * cols + offset(cols - width);
    const room = allCells({ rows: height, cols: width })
      .map(cell => corner + Math.floor(cell / width) * cols + cell % width);

    if (room.some(cell => open.has(cell))) continue;
    room.forEach(cell => open.add(cell));
    doors.push(corner - cols + offset(width - 1));
  }

  for (let row = 0; row < rows; row += 2) {
    for (let col = 0; col < cols; col += 2) {
      const cell = row * cols + col;

      if (!open.has(cell)) dig(board, cell, open, random);
    }
  }

  // One way into each area is enough to connect it. A second door per room adds loops.
  const rock = new Set(allCells(board).filter(cell => !open.has(cell)));
  connect({ ...board, walls: rock });
  doors.forEach(door => rock.delete(door));

  const ends = [...open];

  while (ends.length) {
    const cell = ends.pop();

    if (cell === start || cell === finish || rock.has(cell)) continue;

    const exits = neighbors({ ...board, walls: rock }, cell);

    // Filling a dead end can turn the cell before it into another one.
    if (exits.length < 2) {
      rock.add(cell);
      ends.push(...exits);
    }
  }

  const halls = [...open, ...allCells(board)].filter(cell => !rock.has(cell));
  enclose(board, new Set(halls), walls);
}

// Alan Turing's model of animal markings: nearby cells encourage a wall and those farther out suppress it.
// Noise settles into stripes about as wide as the area that encourages them.
export function coral(board, walls, random) {
  const { cols } = board;
  const zones = allCells(board).map(cell => {
    const near = [];
    const far = [];

    for (const next of square(board, cell, 3)) {
      const distance = Math.hypot(next % cols - cell % cols, Math.floor(next / cols) - Math.floor(cell / cols));

      if (distance < 1.5) near.push(next);
      else if (distance < 3.2) far.push(next);
    }

    return { near, far };
  });
  let wall = zones.map(() => random() < 0.5);

  for (let round = 0; round < 6; round++) {
    const share = cells => cells.filter(cell => wall[cell]).length / cells.length;
    wall = zones.map(({ near, far }) => share(near) > share(far));
  }

  grow(board, new Set(allCells(board).filter(cell => wall[cell])), walls, random);
}

// Mazectric, a relative of Conway's Game of Life. A wall appears beside exactly three others
// and survives beside one to four. Mirrored noise keeps every generation symmetrical.
export function mirrored(board, walls, random) {
  const { rows, cols } = board;
  const squares = allCells(board).map(cell => square(board, cell));
  const mirror = cell => cols >= rows
    ? cell + cols - 1 - 2 * (cell % cols)
    : (rows - 1 - Math.floor(cell / cols)) * cols + cell % cols;
  const fold = cell => Math.abs(cell - mirror(cell));
  const noise = squares.map(() => random() < 0.35);
  let alive = noise.map((_, cell) => noise[Math.min(cell, mirror(cell))]);

  for (let generation = 0; generation < 40; generation++) {
    alive = squares.map((near, cell) => {
      const others = near.filter(next => next !== cell && alive[next]).length;
      return alive[cell] ? others > 0 && others < 5 : others === 3;
    });
  }

  // Draw both halves outward from the mirror line.
  allCells(board)
    .filter(cell => alive[cell])
    .sort((a, b) => fold(a) - fold(b))
    .forEach(cell => walls.add(cell));

  // Mirror the gaps too, or connecting the pockets would break the symmetry.
  const before = [...walls];
  connect({ ...board, walls });
  before.filter(cell => !walls.has(cell)).forEach(cell => walls.delete(mirror(cell)));
}

// The Commodore 64 one-liner: 10 PRINT CHR$(205.5+RND(1)); : GOTO 10
// It fills the screen with random slashes. Moves are never diagonal, so a line of corners is a solid wall.
export function diagonals({ rows, cols }, walls, random) {
  const size = 3;

  for (let top = 0; top < rows; top += size) {
    for (let left = 0; left < cols; left += size) {
      const falling = random() < 0.5;

      for (let step = 0; step < size; step++) {
        const x = left + step;
        const y = top + (falling ? step : size - 1 - step);

        if (x < cols && y < rows) walls.add(y * cols + x);
      }
    }
  }
}

// Let A* design its own worst case. Try random barriers and keep only those that make it search more cells.
export function trap(board, walls, random) {
  const { rows, cols, start, finish } = board;
  const goal = 0.8 * rows * cols;
  let worst = aStar({ ...board, walls });

  // The worse the maze gets, the longer each attempt takes. Searching most of the board is bad enough.
  for (let attempt = 0; attempt < 400 && worst.visited.length < goal; attempt++) {
    const vertical = random() < 0.5;
    const x = Math.floor(random() * cols);
    const y = Math.floor(random() * rows);
    const reach = 2 + Math.floor(random() * Math.min(rows, cols) * 0.7);
    const length = Math.min(reach, vertical ? rows - y : cols - x);
    const barrier = Array.from({ length }, (_, i) => y * cols + x + i * (vertical ? cols : 1))
      .filter(cell => cell !== start && cell !== finish && !walls.has(cell));

    // Unless a barrier crosses the route, that route stays the shortest and A* has no reason to search further.
    if (!barrier.some(cell => worst.path.includes(cell))) continue;
    barrier.forEach(cell => walls.add(cell));

    const search = aStar({ ...board, walls });

    if (search.path.length && search.visited.length > worst.visited.length) worst = search;
    else barrier.forEach(cell => walls.delete(cell));
  }
}
