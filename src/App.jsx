import { useRef, useState } from "react";
import { ArrowUpRight, BookOpen, Columns2, ListOrdered, Moon, Route, Sun } from "lucide-react";
import Dialog from "./Components/Dialog";
import Visualizer from "./PathfindingVisualizer/Visualizer";
import "./App.css";

const repository = "https://github.com/ericrkuo/PathfindingVisualizer";
const themeKey = "pathfinding-visualizer:theme";
const modes = [
  { id: "single", label: "Single", icon: <Route /> },
  { id: "compare", label: "Compare", icon: <Columns2 /> },
  { id: "steps", label: "Step by step", icon: <ListOrdered /> },
];

function prefersLight() {
  try {
    return localStorage.getItem(themeKey) === "light";
  } catch (error) {
    if (error.name !== "SecurityError") throw error;
    console.warn("Storage is blocked. Theme changes will last for this page only.");
    return false;
  }
}

function Guide({ ref }) {
  return (
    <Dialog ref={ref} title="How to use">
      <p>Choose an algorithm and press <strong>Visualize</strong> to watch it find a route from start to finish. Each step moves one cell up, down, left or right.</p>
      <h3>Design a maze</h3>
      <p>Drag with your finger or mouse to draw walls. Start on a wall to erase it. With either tool, drag the start arrow or finish flag to an open cell.</p>
      <p>Pick a maze to try a new layout, or use <strong>Clear board</strong> to remove all walls. Undo reverses the last edit.</p>
      <h3>Read the search</h3>
      <p>Newly visited cells turn turquoise, then settle into green. The gold line shows the route. A red search means there is no path. Try opening a gap in a wall.</p>
      <p><strong>Clear path</strong> keeps the maze for your next run. Use <strong>Skip to end</strong> during playback to see the result immediately.</p>
      <p>Choose <strong>Info</strong> beside the algorithm to see how it works and read its JavaScript without leaving the board.</p>
      <h3>Compare</h3>
      <p>Choose an algorithm above each grid and select <strong>Run both</strong>. Both searches visit one cell per tick. Compare the number of cells visited and the length of each route, not the animation time.</p>
      <p>Editing either grid changes both. Run the comparison again to see the new results.</p>
      <h3>Step by step</h3>
      <p>Use <strong>Back</strong> and <strong>Next</strong> to inspect one visit at a time, or drag the timeline. The blue cell is the current visit. Its details show where it came from, what surrounds it and which cell comes next.</p>
      <p>Choose <strong>Play</strong> to continue from that visit. The last visit reveals the route. Edit the maze in Single or Compare, then return here to inspect it.</p>
      <h3>Keyboard controls</h3>
      <p>Tab to the grid. Move with the arrow keys, use Space to apply a tool, S or F to place a marker, and Ctrl or Cmd + Z to undo.</p>
      <p className="note">Created by Ryan L. and Eric K. <a href={repository} target="_blank" rel="noreferrer">View on GitHub</a></p>
    </Dialog>
  );
}

export default function App() {
  const guide = useRef(null);
  const [mode, setMode] = useState("single");
  const [light, setLight] = useState(prefersLight);
  const toggleLabel = `Switch to ${light ? "dark" : "light"} mode`;

  function toggleTheme() {
    setLight(!light);

    try {
      localStorage.setItem(themeKey, light ? "dark" : "light");
    } catch (error) {
      if (error.name !== "SecurityError" && error.name !== "QuotaExceededError") throw error;
      console.warn("Could not save the theme preference.", error);
    }
  }

  return (
    <div className="app" data-mode={mode} data-theme={light ? "light" : "dark"}>
      <meta name="theme-color" content={light ? "#f5f7fb" : "#0d111a"} />
      <header className="topbar">
        <div className="topbar-content">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" width="36" height="36" />
            <h1>Pathfinding <span>Visualizer</span></h1>
          </div>
          <div className="mode-switch" role="group" aria-label="View mode">
            {modes.map(item => (
              <button key={item.id} aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>
                {item.icon}{item.label}
              </button>
            ))}
          </div>
          <nav aria-label="Resources">
            <button aria-label="How to use" aria-haspopup="dialog" onClick={() => guide.current.showModal()}>
              <BookOpen /><span>How to use</span>
            </button>
            <a href={repository} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
            <span className="divider" />
            <button className="icon-button" aria-label={toggleLabel} title={toggleLabel} onClick={toggleTheme}>
              {light ? <Moon /> : <Sun />}
            </button>
          </nav>
        </div>
      </header>
      <Guide ref={guide} />
      <Visualizer mode={mode} />
    </div>
  );
}
