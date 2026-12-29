import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Eraser, Pencil, RotateCcw, RouteOff, Undo2 } from "lucide-react";
import { algorithms } from "../Algorithms/catalog.js";
import { generateMaze } from "../Mazes/mazes.js";
import { AlgorithmPicker, MazePicker, PlaybackControls } from "../Components/Controls";
import { createBoard, gridSize } from "./board.js";
import Boards from "./Boards";
import { compareSearches } from "./comparison.js";
import StepByStep from "./StepByStep";
import { mazeTimeline, searchTimeline } from "./timeline.js";
import usePlayback from "./usePlayback.js";
import "./Visualizer.css";

const tools = [
  { id: "draw", label: "Draw", icon: <Pencil /> },
  { id: "erase", label: "Erase", icon: <Eraser /> },
];

export default function Visualizer({ mode }) {
  const area = useRef(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [savedBoard, setSavedBoard] = useState(null);
  const [history, setHistory] = useState([]);
  const [choices, setChoices] = useState({ single: ["astar"], compare: ["astar", "dijkstra"], steps: ["bfs"] });
  const { rows, cols } = mode === "steps"
    ? { rows: 9, cols: 17 }
    : gridSize(bounds.width, bounds.height, bounds.cellSize);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;

      // The stylesheet asks for smaller cells at its phone breakpoints.
      const cellSize = Number.parseFloat(getComputedStyle(entry.target).getPropertyValue("--target-cell-size"));

      if (width && height) setBounds({ width, height, cellSize });
    });
    observer.observe(area.current);
    return () => observer.disconnect();
  }, [mode]);

  // Fit the opening example until the user edits it or starts a search.
  const board = useMemo(
    () => savedBoard ?? generateMaze(createBoard(rows, cols), "example"),
    [savedBoard, rows, cols],
  );

  // Turn the view, not the underlying maze, when the device rotates.
  const transpose = (bounds.width - bounds.height) * (board.cols - board.rows) < 0;
  const surface = { board, area, bounds, transpose };

  function saveBoard(next, previous) {
    if (previous) setHistory(items => [...items.slice(-49), previous]);
    setSavedBoard(next);
  }

  function undo() {
    setSavedBoard(history.at(-1));
    setHistory(items => items.slice(0, -1));
  }

  function selectAlgorithm(key, index = 0) {
    setChoices(current => ({
      ...current,
      [mode]: current[mode].map((item, i) => i === index ? key : item),
    }));
  }

  // Switching modes cancels playback, but retains the maze, undo history and algorithm choices.
  if (mode === "steps") {
    return <StepByStep surface={surface} saveBoard={saveBoard} selected={choices.steps[0]} onSelect={selectAlgorithm} />;
  }

  return (
    <Editor
      key={mode}
      surface={surface}
      compare={mode === "compare"}
      selections={choices[mode]}
      onSelect={selectAlgorithm}
      showExample={!savedBoard && mode === "single"}
      saveBoard={saveBoard}
      onUndo={history.length ? undo : null}
    />
  );
}

function Editor({ surface, compare, selections, onSelect, showExample, saveBoard, onUndo }) {
  const { board, bounds, transpose } = surface;
  const [tool, setTool] = useState("draw");
  const [searches, setSearches] = useState(null);
  const playback = usePlayback();
  const results = useMemo(() => showExample ? [algorithms.astar.run(board)] : searches,
    [board, searches, showExample]);

  function edit(next, previous) {
    playback.stop();
    setSearches(null);
    saveBoard(next, previous);
  }

  function undo() {
    if (!onUndo || playback.active) return;
    playback.stop();
    setSearches(null);
    onUndo();
  }

  function onKeyDown(event) {
    if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key === "z") {
      event.preventDefault();
      undo();
    }
  }

  function select(key, index) {
    onSelect(key, index);
    edit(board);
  }

  function chooseMaze(next) {
    edit(next, board);
    setTool("draw");
    playback.play(mazeTimeline(next.walls.size));
  }

  function run() {
    saveBoard(board);

    if (compare) {
      const comparison = compareSearches(board, selections);
      setSearches(comparison.results);
      playback.play(comparison.timeline);
      return;
    }

    const search = algorithms[selections[0]].run(board);
    setSearches([search]);
    playback.play(searchTimeline(search));
  }

  const editing = (
    <>
      <div className="tool-group">
        {compare && <span className="field-label tools-title">Edit both grids</span>}
        <div className="tools" role="group" aria-label="Editing tools">
          {tools.map(item => (
            <button
              key={item.id}
              aria-label={item.label}
              title={item.label}
              aria-pressed={tool === item.id}
              disabled={playback.active}
              onClick={() => setTool(item.id)}
            >
              {item.icon}<span className="tool-label">{item.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="actions">
        <button
          className="icon-button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!onUndo || playback.active}
          onClick={undo}
        >
          <Undo2 />
        </button>
        <span className="divider" />
        <button onClick={() => edit(board)} disabled={!results} aria-label="Clear path" title="Clear path">
          <RouteOff /><span className="action-label">Clear path</span>
        </button>
        <button
          disabled={!board.walls.size && !results}
          onClick={() => chooseMaze(generateMaze(board, "empty"))}
          aria-label="Clear board"
          title="Clear board"
        >
          <RotateCcw /><span className="action-label">Clear board</span>
        </button>
      </div>
    </>
  );
  const boards = (
    <Boards
      surface={surface}
      playback={playback}
      results={results}
      compare={compare}
      selections={selections}
      onSelect={select}
      tool={tool}
      onEdit={edit}
    />
  );

  return (
    <main className={compare ? "compare-workspace" : "workspace"} onKeyDown={onKeyDown}>
      <div className={compare ? "compare-settings" : "settings"}>
        {!compare && (
          <AlgorithmPicker selected={selections[0]} disabled={playback.active} onChange={select} />
        )}
        <MazePicker board={board} transpose={transpose} disabled={playback.active} onChange={chooseMaze} />
        {compare && editing}
      </div>
      <PlaybackControls
        playback={playback}
        onRun={run}
        disabled={!bounds.width}
        compare={compare}
        hasResults={Boolean(results)}
      />
      <p id="grid-instructions" className="sr-only">
        Drag either marker to an open cell, or use the arrow keys to move, Space to apply the selected tool,
        S to move the start and F to move the finish.
      </p>
      {compare ? boards : (
        <section className="workbench" aria-label="Maze editor" data-blocked={results?.[0].path.length === 0 || undefined}>
          {editing}
          {boards}
        </section>
      )}
    </main>
  );
}
