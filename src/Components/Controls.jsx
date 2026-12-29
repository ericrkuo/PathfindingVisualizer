import { useMemo, useRef, useState } from "react";
import {
  Blocks, Check, ChevronDown, Info, Pause, Play, RotateCcw, SkipForward, Waypoints,
} from "lucide-react";
import { algorithms } from "../Algorithms/catalog.js";
import { generateMaze, mazeNames, transposeMaze } from "../Mazes/mazes.js";
import AlgorithmDetails from "./AlgorithmDetails";
import Dialog from "./Dialog";

export function AlgorithmPicker({ selected, onChange, disabled, side }) {
  const info = useRef(null);
  const algorithm = algorithms[selected];
  const infoLabel = `Info & code for ${algorithm.name}`;
  const id = side ? `${side}-algorithm` : "algorithm";

  return (
    <div className={side ? "field side-picker" : "field"}>
      <label className={side ? "sr-only" : "field-label"} htmlFor={id}>
        {side ? `${side} algorithm` : "Algorithm"}
      </label>
      <div className="algorithm-control">
        <div className="picker">
          <Waypoints />
          <span className="full-name">{algorithm.name}</span>
          <span className="short-name">{algorithm.short}</span>
          <ChevronDown />
          <select
            id={id}
            value={selected}
            disabled={disabled}
            onChange={event => onChange(event.target.value)}
          >
            {Object.entries(algorithms).map(([key, item]) =>
              <option key={key} value={key}>{item.name}</option>)}
          </select>
        </div>
        <button
          className="about"
          aria-label={infoLabel}
          title={infoLabel}
          aria-haspopup="dialog"
          onClick={() => info.current.showModal()}
        >
          <Info />{!side && <span>Info<span className="code-label"> &amp; code</span></span>}
        </button>
      </div>
      <Dialog ref={info} className="algorithm-dialog" title={algorithm.name}>
        <AlgorithmDetails key={selected} selected={selected} />
      </Dialog>
    </div>
  );
}

function MazePreview({ board }) {
  const { rows, cols, walls, start, finish } = board;
  const blocks = [...walls].map(cell => `M${cell % cols} ${Math.floor(cell / cols)}h.9v.9h-.9z`);

  return (
    <svg viewBox={`0 0 ${cols} ${rows}`} aria-hidden="true">
      <path fill="var(--wall)" d={blocks.join("")} />
      {[start, finish].map((cell, i) => (
        <circle
          key={cell}
          cx={cell % cols + 0.5}
          cy={Math.floor(cell / cols) + 0.5}
          r="0.6"
          fill={i ? "var(--finish)" : "var(--start)"}
        />
      ))}
    </svg>
  );
}

export function MazePicker({ board, transpose, onChange, disabled }) {
  const dialog = useRef(null);
  const [choices, setChoices] = useState(null);
  const view = useMemo(() => transpose ? transposeMaze(board) : board, [board, transpose]);
  const label = mazeNames[view.maze];
  const previews = choices && choices[0].cols !== view.cols ? choices.map(transposeMaze) : choices;

  function open() {
    // Generate in display coordinates so a rotated board still draws from left to right.
    const presets = Object.keys(mazeNames).filter(name => name !== "custom");
    setChoices(presets.map(name => generateMaze(view, name)));
    dialog.current.showModal();
  }

  function choose(next) {
    dialog.current.close();
    setChoices(null);
    onChange(transpose ? transposeMaze(next) : next);
  }

  return (
    <div className="field">
      <span className="field-label">Maze</span>
      <button
        className="picker"
        aria-label={`Choose maze: ${label}`}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={open}
      >
        <Blocks />
        <span>{label}</span>
        <ChevronDown />
      </button>
      <Dialog ref={dialog} className="maze-dialog" title="Choose a maze" onClose={() => setChoices(null)}>
        <p>Replace the walls and keep your start and finish. Reopen this menu for new layouts.</p>
        <div className="maze-options">
          {previews?.map(choice => (
            <button key={choice.maze} onClick={() => choose(choice)}>
              <MazePreview board={choice} />
              <span>
                {mazeNames[choice.maze]}
                {choice.maze === view.maze && <Check />}
              </span>
            </button>
          ))}
        </div>
      </Dialog>
    </div>
  );
}

export function PlaybackControls({ playback, onRun, disabled, compare = false, hasResults = false }) {
  const { active, paused, toggle, stop } = playback;
  const repeat = compare && hasResults;
  const idleLabel = compare ? (repeat ? "Compare again" : "Run both") : "Visualize";
  const activeLabel = paused ? "Resume" : "Pause";
  const label = active ? `${activeLabel}${compare ? " both" : ""}` : idleLabel;

  return (
    <div className="playback">
      <button className="primary" disabled={disabled} onClick={active ? toggle : onRun}>
        {active && !paused ? <Pause fill="currentColor" /> : repeat && !active ? <RotateCcw /> : <Play fill="currentColor" />}
        {label}
      </button>
      {active && (
        <button className="skip" onClick={stop} title="Skip to end" aria-label="Skip to end">
          <SkipForward />
        </button>
      )}
    </div>
  );
}
