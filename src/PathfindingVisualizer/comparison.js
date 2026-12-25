import { algorithms } from "../Algorithms/catalog.js";
import { searchTimeline } from "./timeline.js";

export function compareSearches(board, selections) {
  const results = selections.map(key => algorithms[key].run(board));
  // Each side starts tracing when it reaches the finish, not when the slower search gets there.
  const tracks = results.map(result => searchTimeline(result, 13));
  const duration = Math.max(...tracks.map(track => track.duration));
  const settled = Math.max(...tracks.map(track => track.settled));
  return { results, timeline: { tracks, duration, settled } };
}

export function comparisonSummary(results, selections) {
  const [left, right] = results;
  const names = selections.map(key => algorithms[key].short);
  const moves = left.path.length - 1;
  const moveGap = Math.abs(left.path.length - right.path.length);
  const visitGap = Math.abs(left.visited.length - right.visited.length);
  const fewer = left.visited.length < right.visited.length ? 0 : 1;
  let title;

  if (!left.path.length && !right.path.length) {
    title = "Neither search found a path";
  } else if (!left.path.length || !right.path.length) {
    title = `Only ${names[left.path.length ? 0 : 1]} found a path`;
  } else if (moveGap) {
    const shorter = left.path.length < right.path.length ? 0 : 1;
    title = `${names[shorter]} found a path ${moveGap} ${moveGap === 1 ? "step" : "steps"} shorter`;
  } else {
    title = `Both found a ${moves}-step path`;
  }

  const detail = visitGap
    ? `${names[fewer]} visited ${visitGap} fewer ${visitGap === 1 ? "cell" : "cells"} than ${names[1 - fewer]} on this maze.`
    : "Both searches visited the same number of cells.";
  return { title, detail };
}
