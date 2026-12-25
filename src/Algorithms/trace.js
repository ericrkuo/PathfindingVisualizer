import { algorithms } from "./catalog.js";
import { comparePriority } from "./BestFirst.js";
import { adjacentCells } from "./Grid.js";

// Record only changes to the frontier. Saving a full queue at every step can take quadratic space.
export function traceSearch(board, algorithm) {
  const visits = [];
  const distances = new Map();
  const trace = {
    visit(cell, parent, details) {
      const distance = parent === null ? 0 : distances.get(parent) + 1;
      distances.set(cell, distance);
      visits.push({ cell, parent, distance, ...details, additions: [] });
    },
    enqueue(cell, priority) {
      const visit = visits.at(-1);
      visit.additions.push({ cell, priority, cost: visit.distance + 1 });
    },
    meet(cell) {
      // The opposite search already visited this cell, possibly several visits ago.
      visits.at(-1).meeting = cell;
    },
  };

  const result = algorithms[algorithm].run(board, trace);
  return { ...result, visits, algorithm };
}

function pendingCells(pending, algorithm, next) {
  if (algorithm === "bfs") return [...pending.keys()];
  if (algorithm === "dfs") return [...pending.keys()].reverse();

  // For equal heap scores, put the actual next removal first rather than inventing a tie-breaker.
  return [...pending.values()]
    .sort((a, b) => comparePriority(a, b) || Number(b.cell === next) - Number(a.cell === next))
    .map(item => item.cell);
}

export function inspectVisit(board, trace, index, transpose = false) {
  const { visits, algorithm } = trace;
  const current = visits[index];

  if (!current) throw new RangeError(`No visit at index ${index}`);

  const seen = new Map();
  const pending = new Map();
  const changes = new Map();
  const next = visits[index + 1]?.cell ?? null;
  const layer = [];

  for (let i = 0; i <= index; i++) {
    const visit = visits[i];
    seen.set(visit.cell, visit);
    pending.delete(visit.cell);

    // Deepening and two-ended searches record discoveries by layer, not queue removals.
    if ((current.limit !== undefined && current.limit === visit.limit) ||
        (current.side && current.side === visit.side && current.distance === visit.distance)) {
      layer.push(visit.cell);
    }

    for (const item of visit.additions) {
      if (i === index) changes.set(item.cell, pending.has(item.cell) ? "updated" : "added");
      // Pushing a pending cell again moves it to the top of the DFS stack.
      pending.delete(item.cell);
      pending.set(item.cell, item);
    }
  }

  function state(cell) {
    if (cell === null) return "edge";
    if (board.walls.has(cell)) return "wall";
    if (seen.has(cell)) return seen.get(cell).side ?? "visited";
    if (changes.has(cell)) return changes.get(cell);
    return pending.has(cell) ? "queued" : "unseen";
  }

  const adjacent = adjacentCells(board, current.cell);

  // Swapping rows and columns makes left point up and down point right.
  if (transpose) adjacent.reverse();

  return {
    ...current,
    next,
    layer,
    checks: adjacent.map(cell => ({ cell, state: state(cell) })),
    frontier: pendingCells(pending, algorithm, next),
  };
}
