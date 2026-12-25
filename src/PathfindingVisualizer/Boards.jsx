import {
  ChartNoAxesColumn, CircleCheck, CirclePause, CircleX, Link2, Route, Search,
} from "lucide-react";
import { algorithms } from "../Algorithms/catalog.js";
import { AlgorithmPicker } from "../Components/Controls";
import { comparisonSummary } from "./comparison.js";
import Grid from "./Grid";
import { frameAt, progressAt } from "./timeline.js";
import { usePlaybackTime } from "./usePlayback.js";
import "./Compare.css";

function Status({ result, frame, visitedCount, steps }) {
  let message = "Ready";
  let icon = <span className="status-dot" />;

  if (frame.paused) {
    message = "Paused";
    icon = <CirclePause />;
  } else if (frame.active) {
    message = !result ? "Building maze" : frame.explored < 1 ? "Searching" : "Tracing path";
    icon = frame.explored < 1 ? <Search /> : <Route />;
  } else if (result) {
    message = result.path.length ? "Path found" : "No path found";
    icon = result.path.length ? <CircleCheck /> : <CircleX className="no-path" />;
  }

  return (
    <div className="status" role="status" data-active={frame.active && !frame.paused || undefined}>
      {icon}{message}
      {result && !frame.active && (
        <span className="sr-only">. {visitedCount} visited, {steps} {steps === 1 ? "step" : "steps"}.</span>
      )}
    </div>
  );
}

function Board({ surface, frame, result, locked, tool, onEdit, side, selected, onChange }) {
  const { area, board, bounds, transpose } = surface;
  const { visitedCount, steps } = result ? progressAt(result, frame) : { visitedCount: 0, steps: 0 };
  const wallCount = result ? board.walls.size : Math.min(board.walls.size, frame.wallsPlaced);
  const status = <Status result={result} frame={frame} visitedCount={visitedCount} steps={steps} />;
  const label = side && `${side} grid: ${algorithms[selected].name}`;

  return (
    <>
      {side && (
        <header className="compare-heading">
          <AlgorithmPicker side={side} selected={selected} onChange={onChange} disabled={locked} />
          {status}
        </header>
      )}
      <div className="board-area" ref={side === "Right" ? undefined : area}>
        {bounds.width > 0 && (
          <Grid
            key={`${board.rows}-${board.cols}`}
            prefix={side && `${side.toLowerCase()}-cell`}
            label={label}
            board={board}
            bounds={bounds}
            transpose={transpose}
            playback={frame}
            locked={locked}
            tool={tool}
            onEdit={onEdit}
            wallCount={wallCount}
            result={result}
            visitedCount={visitedCount}
            steps={steps}
          />
        )}
      </div>
      <footer className="board-footer">
        {!side && status}
        <div className="stats">
          <span className="walls-stat"><b>{wallCount}</b> {wallCount === 1 ? "wall" : "walls"}</span>
          <span className="visited-stat"><b>{visitedCount}</b> visited</span>
          <span className="steps-stat"><b>{steps}</b> {steps === 1 ? "step" : "steps"}</span>
        </div>
      </footer>
    </>
  );
}

function Summary({ results, selections, frames, active, paused }) {
  const done = results && !active;
  const blocked = done && results.every(result => result.path.length === 0);
  const counts = results?.map((result, i) => progressAt(result, frames[i]).visitedCount);
  let title = "One maze, two searches";
  let detail = "Edit either grid, then run both searches to compare visits and path length.";

  if (done) {
    ({ title, detail } = comparisonSummary(results, selections));
  } else if (results) {
    const searching = frames.filter(frame => frame.explored < 1).length;
    title = paused ? "Comparison paused" : searching ? "Comparing searches" : "Tracing paths";
    detail = "Each search visits one cell per tick. The counters show work, not runtime.";

    if (searching === 1) {
      const first = frames.findIndex(frame => frame.explored === 1);
      const name = algorithms[selections[first]].short;
      title = paused ? title : `${name} ${results[first].path.length ? "reached the finish" : "finished exploring"} first`;
      detail = `${algorithms[selections[1 - first]].short} still has cells to explore.`;
    }
  }

  return (
    <footer className="comparison-summary" data-done={done || undefined} data-blocked={blocked || undefined}>
      <div className="summary-icon">
        {blocked ? <CircleX /> : done ? <CircleCheck /> : <ChartNoAxesColumn />}
      </div>
      <div className="summary-copy" aria-live="polite">
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      {counts ? (
        <div className="visit-bars">
          {counts.map((count, i) => (
            <div key={i}>
              <span>{algorithms[selections[i]].short}</span>
              <span className="visit-rail">
                <span style={{ width: `${100 * count / Math.max(1, ...counts)}%` }} />
              </span>
              <b>{count} {count === 1 ? "visit" : "visits"}</b>
            </div>
          ))}
        </div>
      ) : (
        <span className="sync-label"><Link2 />Synchronized visits</span>
      )}
    </footer>
  );
}

// Both grids read the same clock, even when one has already finished tracing its path.
export default function Boards({ surface, playback, results, compare, selections, onSelect, tool, onEdit }) {
  const elapsed = usePlaybackTime(playback);
  const { timeline, active, paused } = playback;
  const props = { surface, locked: active, tool, onEdit };

  if (!compare) {
    return <Board {...props} frame={frameAt(timeline, elapsed, paused)} result={results?.[0]} />;
  }

  const frames = selections.map((_, index) =>
    frameAt(timeline?.tracks ? timeline.tracks[index] : timeline, elapsed, paused));

  return (
    <>
      <div className="comparison-grids">
        {["Left", "Right"].map((side, index) => (
          <section
            key={side}
            className="workbench compare-panel"
            aria-label={`${side} search`}
            data-blocked={results?.[index].path.length === 0 || undefined}
          >
            <Board
              {...props}
              side={side}
              frame={frames[index]}
              result={results?.[index]}
              selected={selections[index]}
              onChange={key => onSelect(key, index)}
            />
          </section>
        ))}
      </div>
      <Summary results={results} selections={selections} frames={frames} active={active} paused={paused} />
    </>
  );
}
