const wallInterval = 10;
const wallDuration = 200;

export function mazeTimeline(count) {
  // Wall zero starts immediately. The final wall can settle after the controls unlock.
  const duration = count * wallInterval;
  const settled = duration - wallInterval + wallDuration;
  const wave = { duration: wallDuration, interval: wallInterval };
  return { maze: true, explore: duration, duration, settled, wave };
}

export function searchTimeline({ visited, path }, interval) {
  const cells = visited.length;
  const steps = Math.max(0, path.length - 1);

  // Cap standalone search time. Synchronized searches instead share one interval per visit.
  const explore = interval ? cells * interval : Math.min(cells * 22, steps ? 2800 : 1600);
  const duration = explore + Math.min(steps * 65, 1600);
  const wave = { duration: path.length ? 1500 : 1000, interval: cells ? explore / cells : 0 };

  // Let the last cells finish changing color after the controls unlock.
  const settled = Math.max(duration, explore + wave.duration);
  return { explore, duration, settled, wave };
}

export function stepTimeline(result, index) {
  const timeline = searchTimeline(result, 58);
  const offset = (index + 1) * timeline.wave.interval;

  // Seeking reveals a settled prefix. Only visits after the playhead should animate.
  return { ...timeline, offset, wave: { ...timeline.wave, from: index + 1 } };
}

export function frameAt(timeline, elapsed, paused = false) {
  const active = Boolean(timeline && elapsed < timeline.duration);
  const tracing = active && elapsed >= timeline.explore;
  return {
    active,
    paused: active && paused,
    elapsed,
    wave: timeline?.wave,
    wallsPlaced: active && timeline.maze ? Math.floor(elapsed / wallInterval) + 1 : Infinity,
    explored: active ? Math.min(1, elapsed / timeline.explore) : 1,
    traced: !active ? 1 : tracing ? (elapsed - timeline.explore) / (timeline.duration - timeline.explore) : 0,
  };
}

export function progressAt(result, frame) {
  const steps = Math.max(0, result.path.length - 1);
  return {
    visitedCount: frame.explored < 1 ? Math.floor(frame.elapsed / frame.wave.interval) : result.visited.length,
    steps: Math.floor(steps * frame.traced),
  };
}
