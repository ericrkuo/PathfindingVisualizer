import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Flag, Play } from "lucide-react";
import { cellName, columnName, editBoard, position, strokeCells } from "./board.js";
import "./Grid.css";

function Marker({ type }) {
  return (
    <span className={`marker ${type}`} aria-hidden="true">
      {type === "start" ? <Play fill="currentColor" /> : <Flag fill="currentColor" />}
    </span>
  );
}

function pointerCell(event, rows, cols, { x, y } = { x: 0, y: 0 }) {
  const rect = event.currentTarget.getBoundingClientRect();
  const col = Math.floor((event.clientX + x - rect.left) * cols / rect.width);
  const row = Math.floor((event.clientY + y - rect.top) * rows / rect.height);

  if (col < 0 || col >= cols || row < 0 || row >= rows) return null;
  return { row, col };
}

const Wall = memo(function Wall({ drawn, style, ...props }) {
  // Editing a generated maze must not replay the existing walls.
  const [handDrawn] = useState(drawn);
  const animation = style ? " placing timed" : handDrawn ? " placing" : "";
  return <div {...props} className={`cell wall${animation}`} style={style} />;
});

// A frame usually changes only a few rows. Their other cell elements retain their identity.
const Row = memo(function Row({ children }) {
  return <div role="row">{children}</div>;
}, (previous, next) => previous.children.length === next.children.length &&
  previous.children.every((cell, column) => cell === next.children[column]));

function prepareLayout(rows, cols, transpose, prefix) {
  function tile(cell, kind, { style, drawn = false, emphasis, caption } = {}) {
    const { row, col } = position(cell, cols, transpose);
    const props = {
      id: `${prefix}-${cell}`,
      role: "gridcell",
      "aria-label": `Row ${row + 1}, column ${col + 1}: ${kind}`,
      style,
    };

    if (kind === "wall") {
      return <Wall key={cell} {...props} drawn={drawn} />;
    }

    return (
      <div
        key={cell}
        {...props}
        className={`cell ${kind}${style ? " discovering" : ""}`}
        data-emphasis={emphasis}
        aria-current={emphasis === "current" ? "step" : undefined}
      >
        {kind === "start" || kind === "finish" ? <Marker type={kind} /> : caption}
      </div>
    );
  }

  const empty = Array.from({ length: rows * cols }, (_, cell) => tile(cell, "empty"));
  return { empty, tile };
}

function prepareCells({ empty, tile }, board, result, wave) {
  const cells = empty.map(base => ({ base }));
  cells[board.start].base = tile(board.start, "start");
  cells[board.finish].base = tile(board.finish, "finish");

  function animate(cell, kind, delay) {
    cells[cell].settledAt = delay + wave.duration;
    const style = {
      animationDelay: `${delay}ms`,
      animationDuration: `${wave.duration}ms`,
    };
    cells[cell].animating = tile(cell, kind, { style });
  }

  let wallIndex = 0;

  for (const cell of board.walls) {
    if (wave && !result) animate(cell, "wall", wallIndex * wave.interval);
    cells[cell].wallIndex = wallIndex++;
    cells[cell].wall = tile(cell, "wall", { drawn: board.maze === "custom" && !result });
  }

  result?.visited.forEach((cell, index) => {
    if (cell === board.start || cell === board.finish) return;

    const entry = cells[cell];
    entry.visitIndex = index;
    entry.visited = tile(cell, "visited");

    if (wave && index >= (wave.from ?? 0)) animate(cell, "visited", (index + 1) * wave.interval);
  });

  result?.path.forEach((cell, index) => {
    if (cell === board.start || cell === board.finish) return;
    cells[cell].step = index;
    cells[cell].path = tile(cell, "path");
  });

  return cells;
}

function visitHighlights(layout, visit, board, transpose, size) {
  const highlights = new Map();

  if (!visit) return highlights;

  function highlight(cell, emphasis) {
    const endpoint = cell === board.start ? "start" : cell === board.finish ? "finish" : null;
    const label = cellName(cell, board.cols, transpose);
    const caption = emphasis && size >= 12 + label.length * 8 ? label : null;
    const kind = endpoint ?? (emphasis === "current" ? "current" : "queued");
    highlights.set(cell, layout.tile(cell, kind, { emphasis, caption }));
  }

  const added = new Set(visit.additions.map(item => item.cell));

  for (const cell of visit.frontier) {
    if (cell === visit.next) highlight(cell, "next");
    else if (added.has(cell)) highlight(cell, "added");
    else highlight(cell);
  }

  if (visit.next !== null) highlight(visit.cell, "current");
  return highlights;
}

function Axes({ rows, cols, size, focus }) {
  function label(index, target, text, spacing) {
    if (index !== target && (index % spacing || Math.abs(index - target) < spacing)) return null;
    return (
      <span key={index} className={index === target ? "axis-focus" : undefined}>
        {text}
      </span>
    );
  }

  return (
    <>
      <div className="column-labels" aria-hidden="true">
        {Array.from({ length: cols }, (_, col) => (
          <div key={col}>{label(col, focus?.col, columnName(col), Math.ceil((cols > 26 ? 18 : 12) / size))}</div>
        ))}
      </div>
      <div className="row-labels" aria-hidden="true">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row}>{label(row, focus?.row, row + 1, Math.ceil(13 / size))}</div>
        ))}
      </div>
    </>
  );
}

function Route({ path, cols, rows, transpose, progress }) {
  const boardCols = transpose ? rows : cols;
  const points = useMemo(() => path.map(cell => {
    const { row, col } = position(cell, boardCols, transpose);
    return `${col + 0.5},${row + 0.5}`;
  }).join(" "), [path, boardCols, transpose]);

  // One orthogonal step spans one SVG unit. The line can advance between whole steps.
  const length = path.length - 1;
  const distance = progress * length;
  const step = Math.floor(distance);
  let tip;

  if (step < length) {
    const from = position(path[step], boardCols, transpose);
    const to = position(path[step + 1], boardCols, transpose);
    const fraction = distance - step;
    tip = (
      <circle
        cx={from.col + 0.5 + (to.col - from.col) * fraction}
        cy={from.row + 0.5 + (to.row - from.row) * fraction}
        r="0.16"
      />
    );
  }

  return (
    <svg className="route" aria-hidden="true" viewBox={`0 0 ${cols} ${rows}`}>
      <polyline points={points} strokeDasharray={length} strokeDashoffset={length - distance} />
      {tip}
    </svg>
  );
}

export default function Grid({
  board, bounds, transpose, tool, onEdit, playback, wallCount, result, visitedCount, steps,
  label = "Pathfinding grid", prefix = "cell", visit, locked = playback.active,
}) {
  const [cursor, setCursor] = useState(board.start);
  const [movingMarker, setMovingMarker] = useState(null);
  const stroke = useRef(null);
  const grid = useRef(null);
  const readOnly = !onEdit;
  const cols = transpose ? board.rows : board.cols;
  const rows = transpose ? board.cols : board.rows;
  const size = Math.min(bounds.width / cols, bounds.height / rows);
  const { elapsed, wave, traced } = playback;
  const layout = useMemo(
    () => prepareLayout(board.rows, board.cols, transpose, prefix),
    [board.rows, board.cols, transpose, prefix],
  );
  const tiles = useMemo(() => prepareCells(layout, board, result, wave), [layout, board, result, wave]);
  const highlights = useMemo(
    () => visitHighlights(layout, visit, board, transpose, size),
    [layout, visit, board, transpose, size],
  );
  const focus = position(cursor, board.cols, transpose);

  useEffect(() => {
    if (readOnly) return;

    const element = grid.current;

    // Otherwise Chrome can consume the next tap to stop a fling after a fast stroke.
    function preventFling(event) {
      if (stroke.current && event.touches.length === 1 && event.cancelable) event.preventDefault();
    }

    element.addEventListener("touchmove", preventFling, { passive: false });
    return () => element.removeEventListener("touchmove", preventFling);
  }, [readOnly]);

  useLayoutEffect(() => {
    if (!wave || !elapsed) return;

    // Seek the active keyframes together instead of rewriting each cell's CSS delay every frame.
    const name = result ? "discover" : "place-wall";

    for (const animation of grid.current.getAnimations({ subtree: true })) {
      if (animation.animationName === name) animation.currentTime = elapsed;
    }
  }, [wave, elapsed, transpose, result]);

  function indexAt(row, col) {
    return transpose ? col * board.cols + row : row * board.cols + col;
  }

  function paint(cell) {
    const drag = stroke.current;

    if (cell === drag.last) return;

    const cells = drag.tool === "start" || drag.tool === "finish"
      ? [cell]
      : strokeCells(drag.last ?? cell, cell, board.cols);
    const next = editBoard(drag.board, drag.tool, cells);
    drag.last = cell;
    setCursor(cell);

    if (next !== drag.board) {
      onEdit(next, drag.changed ? null : drag.board);
      drag.changed = true;
      drag.board = next;
    }
  }

  // A fingertip is wider than a phone's cells, so a touch that lands just beside a marker picks it up too.
  // Keep the gap between them while dragging, or a tap would move the marker.
  function reachMarker(event) {
    const rect = event.currentTarget.getBoundingClientRect();

    for (const cell of [board.start, board.finish]) {
      const { row, col } = position(cell, board.cols, transpose);
      const x = rect.left + (col + 0.5) * size - event.clientX;
      const y = rect.top + (row + 0.5) * size - event.clientY;

      // Stop short of the next cell's center so that cell can still be tapped.
      if (Math.hypot(x, y) < 0.8 * size) return { cell, offset: { x, y } };
    }

    return null;
  }

  function pointerDown(event) {
    if (readOnly || locked || !event.isPrimary || event.button !== 0) return;

    const point = pointerCell(event, rows, cols);

    if (!point) return;

    const touched = indexAt(point.row, point.col);
    const onMarker = touched === board.start || touched === board.finish;
    const reached = event.pointerType === "touch" && !onMarker ? reachMarker(event) : null;
    const cell = reached?.cell ?? touched;
    const marker = cell === board.start ? "start" : cell === board.finish ? "finish" : null;
    const action = marker ?? (board.walls.has(cell) ? "erase" : tool);

    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    setMovingMarker(marker);
    stroke.current = {
      pointerId: event.pointerId, board, tool: action, last: null, changed: false, offset: reached?.offset,
    };
    paint(cell);
  }

  function pointerMove(event) {
    if (locked || event.pointerId !== stroke.current?.pointerId) return;

    const point = pointerCell(event, rows, cols, stroke.current.offset);

    if (point) paint(indexAt(point.row, point.col));
    else stroke.current.last = null;
  }

  function endStroke(event) {
    if (event.pointerId !== stroke.current?.pointerId) return;
    if (event.type === "pointerup") pointerMove(event);
    stroke.current = null;
    setMovingMarker(null);
  }

  function keyDown(event) {
    if (readOnly || locked || event.ctrlKey || event.metaKey || event.altKey) return;

    const { row, col } = position(cursor, board.cols, transpose);
    const key = event.key.toLowerCase();
    const actions = { s: "start", f: "finish", delete: "erase", backspace: "erase" };

    if (key === "arrowleft") setCursor(indexAt(row, Math.max(0, col - 1)));
    else if (key === "arrowright") setCursor(indexAt(row, Math.min(cols - 1, col + 1)));
    else if (key === "arrowup") setCursor(indexAt(Math.max(0, row - 1), col));
    else if (key === "arrowdown") setCursor(indexAt(Math.min(rows - 1, row + 1), col));
    else if (key === " " || key === "enter" || Object.hasOwn(actions, key)) {
      const action = actions[key] ?? (tool === "draw" && board.walls.has(cursor) ? "erase" : tool);
      const next = editBoard(board, action, [cursor]);

      if (next !== board) onEdit(next, board);
    } else {
      return;
    }

    event.preventDefault();
  }

  function renderCell(row, col) {
    const index = indexAt(row, col);
    const cell = tiles[index];

    if (visit && highlights.has(index)) return highlights.get(index);
    if (cell.path && cell.step <= steps) return cell.path;
    if (cell.wall && cell.wallIndex >= wallCount) return cell.base;
    if (cell.visited && cell.visitIndex >= visitedCount) return cell.base;
    if (cell.animating && elapsed < cell.settledAt) return cell.animating;

    return cell.wall ?? cell.visited ?? cell.base;
  }

  return (
    <div
      ref={grid}
      className={traced > 0 && result?.path.length === 2 ? "grid adjacent" : "grid"}
      role="grid"
      aria-label={label}
      aria-describedby={readOnly ? undefined : "grid-instructions"}
      aria-activedescendant={readOnly ? undefined : `${prefix}-${cursor}`}
      aria-readonly={readOnly}
      aria-disabled={locked}
      data-moving={movingMarker}
      tabIndex={readOnly ? -1 : 0}
      style={{ "--cell-size": `${size}px`, width: size * cols, height: size * rows }}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
      onLostPointerCapture={endStroke}
      onKeyDown={keyDown}
      onContextMenu={event => event.preventDefault()}
    >
      {Array.from({ length: rows }, (_, row) => (
        <Row key={row}>
          {Array.from({ length: cols }, (_, col) => renderCell(row, col))}
        </Row>
      ))}
      {traced > 0 && result?.path.length > 1 && (
        <Route path={result.path} cols={cols} rows={rows} transpose={transpose} progress={traced} />
      )}
      {readOnly ? (
        <Axes
          rows={rows}
          cols={cols}
          size={size}
          focus={visit && position(visit.meeting ?? visit.cell, board.cols, transpose)}
        />
      ) : (
        <span
          className="cursor"
          aria-hidden="true"
          style={{ left: focus.col * size, top: focus.row * size }}
        />
      )}
    </div>
  );
}
