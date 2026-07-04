import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const MIN_SCALE = 0.5;
const MAX_SCALE = 3;
const DRAG_THRESHOLD_PX = 10;

function clampScale(scale) {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

// Wraps a viewport ref: exposes { scale, x, y } for a CSS transform, plus
// pointer/wheel handlers implementing wheel-zoom-to-cursor, drag-to-pan
// (distinguished from a click via a movement threshold), pinch-to-zoom, and
// a fit/reset action.
//
// Taps are reported via `onTap(clientX, clientY)` rather than relying on the
// browser's native click: setPointerCapture (needed so a fast drag keeps
// tracking even if the cursor leaves the viewport) retargets the synthetic
// click event to the capturing element per the Pointer Events spec, so a
// click handler on the individual block divs would never fire.
export function useZoomPan(viewportRef, onTap) {
  const [transform, setTransform] = useState({ scale: 1, x: 0, y: 0 });
  const transformRef = useRef(transform);
  transformRef.current = transform;

  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  const didDragRef = useRef(false);
  const wasMultiRef = useRef(false);
  const pointersRef = useRef(new Map()); // pointerId -> {x, y}
  const dragRef = useRef(null); // { lastX, lastY, moved }
  const pinchRef = useRef(null); // { lastDistance, lastMidpoint }

  const zoomAt = useCallback((newScaleRaw, clientX, clientY) => {
    const rect = viewportRef.current.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    setTransform((prev) => {
      const newScale = clampScale(newScaleRaw);
      const stageX = (px - prev.x) / prev.scale;
      const stageY = (py - prev.y) / prev.scale;
      return {
        scale: newScale,
        x: px - stageX * newScale,
        y: py - stageY * newScale,
      };
    });
  }, [viewportRef]);

  // Attached natively (not via JSX onWheel) because React registers wheel
  // handlers as passive by default, which silently ignores preventDefault —
  // without it the page would scroll/zoom underneath our own zoom-to-cursor.
  useEffect(() => {
    const node = viewportRef.current;
    if (!node) return undefined;

    const onWheelNative = (e) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.006);
      zoomAt(transformRef.current.scale * factor, e.clientX, e.clientY);
    };

    node.addEventListener("wheel", onWheelNative, { passive: false });
    return () => node.removeEventListener("wheel", onWheelNative);
  }, [viewportRef, zoomAt]);

  const onPointerDown = useCallback((e) => {
    if (e.button != null && e.button !== 0 && e.pointerType === "mouse") return;

    viewportRef.current?.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      didDragRef.current = false;
      wasMultiRef.current = false;
      dragRef.current = { lastX: e.clientX, lastY: e.clientY, moved: 0 };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      wasMultiRef.current = true;
      dragRef.current = null;
      const [a, b] = pointersRef.current.values();
      pinchRef.current = { lastDistance: distance(a, b), lastMidpoint: midpoint(a, b) };
    }
  }, [viewportRef]);

  const onPointerMove = useCallback((e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [a, b] = pointersRef.current.values();
      const dist = distance(a, b);
      const mid = midpoint(a, b);
      const { lastDistance, lastMidpoint } = pinchRef.current;

      if (lastDistance > 0) {
        const factor = dist / lastDistance;
        const rect = viewportRef.current.getBoundingClientRect();
        const px = mid.x - rect.left;
        const py = mid.y - rect.top;
        setTransform((prev) => {
          const newScale = clampScale(prev.scale * factor);
          const stageX = (px - prev.x) / prev.scale;
          const stageY = (py - prev.y) / prev.scale;
          return { scale: newScale, x: px - stageX * newScale, y: py - stageY * newScale };
        });
      }
      pinchRef.current = { lastDistance: dist, lastMidpoint: mid };
      didDragRef.current = true;
      return;
    }

    if (dragRef.current) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.moved += Math.hypot(dx, dy);

      if (dragRef.current.moved > DRAG_THRESHOLD_PX) {
        didDragRef.current = true;
      }
      if (didDragRef.current) {
        setTransform((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
      }
    }
  }, [viewportRef]);

  const endPointer = useCallback((e) => {
    const wasLastPointer = pointersRef.current.size === 1;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;

    if (wasLastPointer) {
      if (!didDragRef.current && !wasMultiRef.current) {
        onTapRef.current?.(e.clientX, e.clientY);
      }
      dragRef.current = null;
      wasMultiRef.current = false;
    }
  }, []);

  const zoomByButton = useCallback((factor) => {
    const rect = viewportRef.current.getBoundingClientRect();
    zoomAt(transformRef.current.scale * factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }, [viewportRef, zoomAt]);

  const zoomIn = useCallback(() => zoomByButton(1.4), [zoomByButton]);
  const zoomOut = useCallback(() => zoomByButton(1 / 1.4), [zoomByButton]);
  const resetView = useCallback(() => setTransform({ scale: 1, x: 0, y: 0 }), []);

  const handlers = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
    }),
    [onPointerDown, onPointerMove, endPointer]
  );

  return { transform, handlers, zoomIn, zoomOut, resetView };
}
