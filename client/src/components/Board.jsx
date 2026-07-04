import { useCallback, useRef, useState } from "react";
import { Block } from "./Block.jsx";
import { useZoomPan } from "../hooks/useZoomPan.js";
import { GRID_COLS, TOTAL_BLOCKS } from "../lib/config.js";
import { IconPlus, IconMinus, IconMaximize } from "./icons.jsx";
import "./Board.css";

export function Board({ board, owners, pendingIds, poppingIds, shakingIds, myColor, onClaim }) {
  const cardRef = useRef(null);
  const viewportRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  // Resolve which block was under a confirmed tap (not a drag) and claim it.
  // See useZoomPan for why this can't just be a click handler on Block.
  const handleTap = useCallback(
    (clientX, clientY) => {
      const el = document.elementFromPoint(clientX, clientY);
      const idAttr = el?.dataset?.id;
      if (idAttr == null) return;
      onClaim(Number(idAttr));
    },
    [onClaim]
  );

  const { transform, handlers, zoomIn, zoomOut, resetView } = useZoomPan(viewportRef, handleTap);

  const handleGridMouseMove = useCallback(
    (e) => {
      const idAttr = e.target?.dataset?.id;
      if (idAttr == null) {
        setTooltip(null);
        return;
      }
      const id = Number(idAttr);
      const ownerId = board[id];
      if (ownerId == null) {
        setTooltip(null);
        return;
      }
      const owner = owners[ownerId];
      if (!owner) {
        setTooltip(null);
        return;
      }
      const rect = cardRef.current.getBoundingClientRect();
      setTooltip({
        x: e.clientX - rect.left + 12,
        y: e.clientY - rect.top - 6,
        name: owner.name,
        color: owner.color,
      });
    },
    [board, owners]
  );

  const hideTooltip = useCallback(() => setTooltip(null), []);

  return (
    <div className="bc-board-card" ref={cardRef}>
      <div
        className="bc-viewport"
        ref={viewportRef}
        {...handlers}
      >
        <div
          className="bc-stage"
          style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}
        >
          <div
            className="bc-grid"
            style={{ gridTemplateColumns: `repeat(${GRID_COLS}, 1fr)` }}
            onMouseMove={handleGridMouseMove}
            onMouseLeave={hideTooltip}
          >
            {Array.from({ length: TOTAL_BLOCKS }, (_, id) => {
              const ownerId = board[id];
              return (
                <Block
                  key={id}
                  id={id}
                  ownerColor={ownerId != null ? owners[ownerId]?.color ?? null : null}
                  pending={pendingIds.has(id)}
                  myColor={myColor}
                  popping={poppingIds.has(id)}
                  shaking={shakingIds.has(id)}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="bc-zoom-controls">
        <button type="button" className="bc-zoom-btn" aria-label="Zoom in" onClick={zoomIn}>
          <IconPlus />
        </button>
        <div className="bc-zoom-divider" />
        <button type="button" className="bc-zoom-btn" aria-label="Zoom out" onClick={zoomOut}>
          <IconMinus />
        </button>
        <div className="bc-zoom-divider" />
        <button type="button" className="bc-zoom-btn" aria-label="Reset view" onClick={resetView}>
          <IconMaximize />
        </button>
      </div>

      {tooltip && (
        <div className="bc-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          <span className="bc-tooltip-dot" style={{ background: tooltip.color }} />
          <span>{tooltip.name}</span>
        </div>
      )}
    </div>
  );
}
