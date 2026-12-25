import { useMemo, useState } from "react";
import {
  Grid2x2, Pause, Play, RotateCcw, SkipForward, StepBack, StepForward,
} from "lucide-react";
import { inspectVisit, traceSearch } from "../Algorithms/trace.js";
import { AlgorithmPicker, MazePicker } from "../Components/Controls";
import Grid from "./Grid";
import { frameAt, mazeTimeline, progressAt, stepTimeline } from "./timeline.js";
import usePlayback, { usePlaybackTime } from "./usePlayback.js";
import VisitDetails from "./VisitDetails";
import "./StepByStep.css";

function StepControls({ index, total, playback, building, onSeek, onPlay }) {
  const { active, paused } = playback;
  const last = index === total - 1;
  const label = active ? (paused ? "Resume" : "Pause") : last ? "Replay" : "Play";
  const progress = total > 1 ? index / (total - 1) : 1;

  return (
    <div className="step-controls" role="group" aria-label="Step playback">
      <div className="step-buttons">
        <button disabled={building || index === 0} onClick={() => onSeek(index - 1)}>
          <StepBack />Back
        </button>
        <button className="primary" onClick={onPlay} disabled={!active && (building || total === 1)}>
          {active && !paused ? <Pause fill="currentColor" /> :
            !active && last ? <RotateCcw /> : <Play fill="currentColor" />}
          {label}
        </button>
        <button disabled={building || last} onClick={() => onSeek(index + 1)}>
          <StepForward />Next
        </button>
      </div>
      <div className="step-progress">
        <input
          type="range"
          min={1}
          max={total}
          value={index + 1}
          aria-label="Search step"
          aria-valuetext={`Step ${index + 1} of ${total}`}
          disabled={building || total === 1}
          style={{ "--progress": `${progress * 100}%` }}
          onChange={event => onSeek(event.target.valueAsNumber - 1)}
        />
        <span>Step {index + 1} of {total}</span>
      </div>
    </div>
  );
}

export default function StepByStep({ surface, saveBoard, selected, onSelect }) {
  const { board, area, bounds, transpose } = surface;
  const [manualIndex, setManualIndex] = useState(0);
  const playback = usePlayback();
  const elapsed = usePlaybackTime(playback);
  const frame = frameAt(playback.timeline, elapsed, playback.paused);
  const building = Boolean(playback.timeline?.maze);
  const trace = useMemo(() => traceSearch(board, selected), [board, selected]);
  const total = trace.visits.length;

  // A manual position freezes the prefix. During playback the clock also drives the final route.
  const index = manualIndex ?? progressAt(trace, frame).visitedCount - 1;
  const visit = useMemo(() => inspectVisit(board, trace, index, transpose), [board, trace, index, transpose]);
  const done = !building && index === total - 1;
  const wallCount = Math.min(board.walls.size, frame.wallsPlaced);
  const showQueue = selected !== "iddfs" && selected !== "bidirectional";

  function seek(index) {
    saveBoard(board);
    playback.stop();
    setManualIndex(index);
  }

  function play() {
    if (playback.active) {
      playback.toggle();
      return;
    }

    saveBoard(board);
    setManualIndex(null);
    playback.play(stepTimeline(trace, done ? 0 : index));
  }

  function chooseMaze(next) {
    saveBoard(next, board);
    setManualIndex(0);
    playback.play(mazeTimeline(next.walls.size));
  }

  const resetLabel = building ? "Skip to end" : "Restart search";

  return (
    <main className="step-workspace">
      <div className="settings">
        <AlgorithmPicker
          selected={selected}
          disabled={building}
          onChange={key => {
            onSelect(key);
            seek(0);
          }}
        />
        <MazePicker board={board} transpose={transpose} disabled={building} onChange={chooseMaze} />
      </div>
      <button className="step-reset" onClick={() => seek(0)} aria-label={resetLabel} title={resetLabel}>
        {building ? <SkipForward /> : <RotateCcw />}<span>{resetLabel}</span>
      </button>
      <div className="step-content">
        <section className="step-board" aria-label="Search grid" data-blocked={!trace.path.length || undefined}>
          <header>
            <h2><Grid2x2 />Search grid</h2>
            <div className="step-legend">
              <span className="visited-stat">Visited</span>
              {showQueue && <span className="queued-stat">{selected === "dfs" ? "Stacked" : "Queued"}</span>}
              {!done && <span className="current-stat">Current</span>}
              {done && trace.path.length > 0 && <span className="steps-stat">Path</span>}
              <span className="walls-stat">Wall</span>
            </div>
          </header>
          <div className="board-area" ref={area}>
            {bounds.width > 0 && (
              <Grid
                board={board}
                bounds={bounds}
                transpose={transpose}
                label="Search grid"
                playback={done ? frame : { ...frame, traced: 0 }}
                wallCount={wallCount}
                result={building ? null : trace}
                visit={building ? null : visit}
                visitedCount={index + 1}
                steps={done ? progressAt(trace, frame).steps : 0}
              />
            )}
          </div>
        </section>
        {building ? (
          <section className="visit-details building" role="status">
            <Grid2x2 />
            <h2>{playback.paused ? "Paused" : "Building maze"}</h2>
            <span>{wallCount} of {board.walls.size} walls</span>
          </section>
        ) : (
          <VisitDetails
            board={board}
            transpose={transpose}
            trace={trace}
            visit={visit}
            nextVisit={trace.visits[index + 1]}
            playing={frame.active && !frame.paused}
          />
        )}
      </div>
      <StepControls
        index={index}
        total={total}
        playback={playback}
        building={building}
        onSeek={seek}
        onPlay={play}
      />
    </main>
  );
}
