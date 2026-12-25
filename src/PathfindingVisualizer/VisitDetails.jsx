import { memo } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, CircleCheck, CirclePause, CirclePlay,
  CircleX, Crosshair, Info,
} from "lucide-react";
import { algorithms } from "../Algorithms/catalog.js";
import { cellName } from "./board.js";

const directions = [
  ["Up", ArrowUp], ["Right", ArrowRight], ["Down", ArrowDown], ["Left", ArrowLeft],
];

const stopReasons = {
  bfs: "BFS checks cells in order of distance.",
  dfs: "DFS stops at the first route it finds. A different branch could be shorter.",
  iddfs: "Every smaller depth limit was tried first.",
  astar: "The remaining distance estimate never overstates the cost, so the first finish is optimal.",
  dijkstra: "Dijkstra always takes the lowest cost so far. No cheaper route remains.",
  greedy: "Greedy follows the closest-looking cell. The first route it finds may not be the shortest.",
  bidirectional: "The two searches take turns exploring whole layers until their routes meet.",
};

function moves(count) {
  return `${count} ${count === 1 ? "move" : "moves"}`;
}

function NeighborChecks({ visit, name, stack }) {
  const labels = {
    edge: "Edge",
    wall: "Wall",
    visited: "Visited",
    start: "Start side",
    finish: "Finish side",
    unseen: visit.limit === undefined ? "Unseen" : "At limit",
    queued: stack ? "On stack" : "In queue",
    added: stack ? "Added to stack" : "Added to queue",
    updated: stack ? "Moved to top" : "Lower cost",
  };
  const added = visit.checks.filter(check => check.state === "added").length;
  const heading = visit.side ? "Neighbors at discovery" : "Neighbor checks";

  return (
    <div className="neighbor-checks">
      <h3>
        {heading}
        {visit.side ? <span>From {visit.side}</span> :
          visit.limit !== undefined ? <span>Depth limit: {visit.limit}</span> : <span>{added} added</span>}
      </h3>
      <ul aria-label={heading}>
        {visit.checks.map(({ cell, state }, i) => {
          const [direction, Arrow] = directions[i];
          const changed = state === "added" || state === "updated";
          return (
            <li key={direction} data-state={state}>
              <Arrow aria-label={direction} />
              <b>{cell === null ? direction : name(cell)}</b>
              <span>{changed && <Check />}{labels[state]}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function frontierText(algorithm, visit, next) {
  switch (algorithm) {
    case "bfs":
      return ["Queue", "New cells join the back of the queue."];
    case "dfs":
      return ["Stack", "The newest cell comes first. Each pending cell appears once."];
    case "astar":
      return ["Priority queue", `Best estimate: ${moves(next.priority)} from start to finish.`];
    case "dijkstra":
      return ["Priority queue", `Lowest cost so far: ${moves(next.priority)} from the start.`];
    case "greedy": {
      const distance = Number(next.priority.toFixed(2));
      return ["Priority queue", `Closest to the finish: ${distance} ${distance === 1 ? "cell" : "cells"} in a straight line.`];
    }
    case "iddfs":
      return ["New at this limit", `Depth ${visit.limit}. Each pass goes one move deeper. Only first visits count.`];
    case "bidirectional":
      return [
        `${visit.side === "start" ? "Start" : "Finish"} layer ${visit.distance}`,
        `The searches alternate layers. The next visit is from the ${next.side}.`,
      ];
    default:
      throw new Error(`Unknown algorithm: ${algorithm}`);
  }
}

function Frontier({ algorithm, visit, nextVisit, name }) {
  const [title, hint] = frontierText(algorithm, visit, nextVisit);
  const cells = visit.layer.length ? visit.layer : visit.frontier;
  const added = new Set(visit.additions.map(item => item.cell));

  return (
    <div className="frontier">
      <h3>{title} ({cells.length})<span>Next: {name(visit.next)}</span></h3>
      <ol key={visit.cell} aria-label={title}>
        {cells.map(cell => (
          <li
            key={cell}
            data-emphasis={cell === visit.next ? "next" : added.has(cell) ? "added" : undefined}
          >
            {name(cell)}
          </li>
        ))}
      </ol>
      <p>{hint}</p>
    </div>
  );
}

function Outcome({ trace, visit, finish }) {
  const { algorithm, path, visited } = trace;
  const found = path.length > 0;
  const { optimal } = algorithms[algorithm];
  const length = Math.max(0, path.length - 1);
  let reason = "No cells remain that can connect the markers. Try opening a gap in Single or Compare.";

  if (found) {
    reason = stopReasons[algorithm];

    if (optimal) reason += ` No route to ${finish} can take fewer than ${moves(length)}.`;
  }

  return (
    <div className="step-result">
      <dl>
        {found && (
          <div>
            <dt>Shortest path</dt>
            <dd>{optimal ? "Guaranteed" : "Not guaranteed"}</dd>
          </div>
        )}
        <div><dt>Cells visited</dt><dd>{visited.length}</dd></div>
        <div><dt>Route length</dt><dd>{moves(length)}</dd></div>
        {visit.limit !== undefined ? (
          <div><dt>Last discovery depth</dt><dd>{visit.limit}</dd></div>
        ) : !visit.side && (
          <div><dt>Still in {algorithm === "dfs" ? "stack" : "queue"}</dt><dd>{visit.frontier.length}</dd></div>
        )}
      </dl>
      <div className="stop-reason">
        <h3><Info />Why stop here?</h3>
        <p>{reason}</p>
      </div>
    </div>
  );
}

export default memo(function VisitDetails({ board, transpose, trace, visit, nextVisit, playing }) {
  const name = cell => cellName(cell, board.cols, transpose);
  const found = trace.path.length > 0;
  const done = visit.next === null;
  const state = done ? (found ? "Found" : "No path") : playing ? "Playing" : "Paused";
  const Icon = done ? (found ? CircleCheck : CircleX) : playing ? CirclePlay : CirclePause;
  const origin = visit.side ?? "start";
  let title = `${moves(visit.distance)} from ${origin}`;
  let subtitle = visit.parent === null
    ? (origin === "start" ? "Starting cell" : "Finish cell")
    : `Reached from ${name(visit.parent)}`;

  if (done) {
    title = !found ? "No path found" : visit.meeting !== undefined ? "Searches met" : "Finish reached";
    subtitle = found ? `${moves(trace.path.length - 1)} from ${name(board.start)}` : "Search exhausted";

    if (visit.meeting !== undefined) subtitle += ` to ${name(board.finish)}`;
  }

  return (
    <section className="visit-details" aria-label="Visit details" data-outcome={done ? state : undefined}>
      <header>
        <h2><Crosshair />Visit details</h2>
        <span role="status" className="visit-state"><Icon />{state}</span>
      </header>
      <div className="visit-body">
        <div className="visit-current" aria-live={playing ? "off" : "polite"}>
          <b>{name(visit.meeting ?? visit.cell)}</b>
          <div><h3>{title}</h3><p>{subtitle}</p></div>
        </div>
        {done ? <Outcome trace={trace} visit={visit} finish={name(board.finish)} /> : (
          <>
            <NeighborChecks visit={visit} name={name} stack={trace.algorithm === "dfs"} />
            <Frontier algorithm={trace.algorithm} visit={visit} nextVisit={nextVisit} name={name} />
          </>
        )}
      </div>
    </section>
  );
});
