import { useEffect, useEffectEvent, useState } from "react";

export default function usePlayback() {
  const [run, setRun] = useState(null);

  function play(timeline) {
    setRun(timeline.duration ? { timeline, active: true, paused: false } : null);
  }

  function finish(timeline, settled) {
    setRun(current => {
      if (current?.timeline !== timeline) return current;
      return settled ? null : { ...current, active: false };
    });
  }

  return {
    play,
    finish,
    timeline: run?.timeline,
    active: run?.active ?? false,
    paused: run?.paused ?? false,
    toggle: () => setRun(current => current?.active ? { ...current, paused: !current.paused } : current),
    stop: () => setRun(null),
  };
}

// Only the board and counters need new React output on each frame.
export function usePlaybackTime({ timeline, paused, finish }) {
  const [frame, setFrame] = useState(null);
  const elapsed = timeline && frame?.timeline === timeline ? frame.elapsed : timeline?.offset ?? 0;
  const resumeTime = useEffectEvent(() => elapsed);
  const onFinish = useEffectEvent(finish);

  useEffect(() => {
    if (!timeline || paused) return;

    let time = resumeTime();
    let last = performance.now();
    let request = requestAnimationFrame(tick);

    function tick(now) {
      const previous = time;
      time += Math.max(0, now - last);
      last = now;

      if (time >= timeline.settled) {
        onFinish(timeline, true);
        return;
      }

      if (previous < timeline.duration && time >= timeline.duration) onFinish(timeline, false);
      setFrame({ timeline, elapsed: time });
      request = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(request);
  }, [timeline, paused]);

  return elapsed;
}
