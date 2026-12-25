import { memo } from "react";
import { CodeXml } from "lucide-react";
import { algorithms } from "../Algorithms/catalog.js";
import astar from "../Algorithms/Astar.js?raw";
import bestFirst from "../Algorithms/BestFirst.js?raw";
import bfs from "../Algorithms/BFS.js?raw";
import bidirectional from "../Algorithms/BiDirectional.js?raw";
import dfs from "../Algorithms/DFS.js?raw";
import dijkstra from "../Algorithms/Dijkstra.js?raw";
import greedy from "../Algorithms/GreedyBestFS.js?raw";
import grid from "../Algorithms/Grid.js?raw";
import iddfs from "../Algorithms/IDDFS.js?raw";

const sources = { astar, bfs, bidirectional, dfs, dijkstra, greedy, iddfs };

function Source({ code }) {
  const lines = code.trimEnd().split(/(\r?\n)/);
  const annotated = lines.map((line, index) => line.trimStart().startsWith("//")
    ? <span className="source-comment" key={index}>{line}</span>
    : line);
  return <pre><code>{annotated}</code></pre>;
}

export default memo(function AlgorithmDetails({ selected }) {
  const algorithm = algorithms[selected];
  const usesPriorityQueue = ["astar", "dijkstra", "greedy"].includes(selected);

  return (
    <>
      <h3>How it works</h3>
      <p>{algorithm.description}</p>
      {algorithm.gridNote && (
        <p className="grid-note"><strong>On this grid:</strong> {algorithm.gridNote}</p>
      )}
      <dl>
        <div><dt>Shortest path</dt><dd>{algorithm.optimal ? "Guaranteed" : "Not guaranteed"}</dd></div>
        <div><dt>Worst-case time</dt><dd>{algorithm.time}</dd></div>
      </dl>
      <p className="note">V is the number of cells and E is the number of connections between them.</p>
      <h3 className="source-heading"><CodeXml />Source code <span>JavaScript</span></h3>
      <Source code={sources[selected]} />
      {usesPriorityQueue && (
        <details open>
          <summary>Shared priority queue search</summary>
          <Source code={bestFirst} />
        </details>
      )}
      <details>
        <summary>Grid neighbors and path reconstruction</summary>
        <Source code={grid} />
      </details>
    </>
  );
});
