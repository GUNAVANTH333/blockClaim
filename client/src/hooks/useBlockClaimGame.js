import { useCallback, useEffect, useRef, useState } from "react";
import { createSocket } from "../lib/socket.js";
import { TOTAL_BLOCKS } from "../lib/config.js";

const POP_DURATION_MS = 500;
const SHAKE_DURATION_MS = 500;
const TOAST_THROTTLE_MS = 600;
const TOAST_LIFETIME_MS = 3200;
const MAX_TOASTS = 3;

let toastSeq = 0;

export function useBlockClaimGame(session) {
  const [board, setBoard] = useState(() => Array(TOTAL_BLOCKS).fill(null));
  const [owners, setOwners] = useState({});
  const [online, setOnline] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState("connecting");
  const [myName, setMyName] = useState("");
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const [poppingIds, setPoppingIds] = useState(() => new Set());
  const [shakingIds, setShakingIds] = useState(() => new Set());
  const [toasts, setToasts] = useState([]);

  const socketRef = useRef(null);
  const timeoutsRef = useRef(new Set());
  const lastToastAtRef = useRef(0);

  // Mirrors of board/pendingIds so claimBlock can stay referentially stable
  // (see below) instead of being recreated on every claim anywhere on the
  // board, which would defeat Block's memoization for all 600 cells.
  const boardRef = useRef(board);
  boardRef.current = board;
  const pendingIdsRef = useRef(pendingIds);
  pendingIdsRef.current = pendingIds;

  // session resolves asynchronously (after the initial render, where it's
  // still null), so myName can't just be initialized from session?.name via
  // useState — sync it in whenever the resolved session first arrives.
  useEffect(() => {
    if (session?.name) setMyName(session.name);
  }, [session?.name]);

  const runAfter = useCallback((ms, fn) => {
    const handle = setTimeout(() => {
      timeoutsRef.current.delete(handle);
      fn();
    }, ms);
    timeoutsRef.current.add(handle);
  }, []);

  const flagTransient = useCallback(
    (setFn, blockId, duration) => {
      setFn((prev) => {
        const next = new Set(prev);
        next.add(blockId);
        return next;
      });
      runAfter(duration, () => {
        setFn((prev) => {
          if (!prev.has(blockId)) return prev;
          const next = new Set(prev);
          next.delete(blockId);
          return next;
        });
      });
    },
    [runAfter]
  );

  const pushToast = useCallback((name, color) => {
    const now = Date.now();
    if (now - lastToastAtRef.current < TOAST_THROTTLE_MS) return;
    lastToastAtRef.current = now;

    const id = ++toastSeq;
    setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, name, color }]);
    runAfter(TOAST_LIFETIME_MS, () => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    });
  }, [runAfter]);

  useEffect(() => {
    if (!session?.token) return undefined;

    const socket = createSocket(session.token);
    socketRef.current = socket;
    socket.connect();

    socket.on("connect", () => setConnectionStatus("connected"));
    socket.on("disconnect", () => setConnectionStatus("reconnecting"));
    socket.io.on("reconnect_attempt", () => setConnectionStatus("reconnecting"));

    socket.on("board:snapshot", (payload) => {
      setBoard(payload.board);
      setOwners(payload.users);
      setOnline(payload.online);
      // A fresh snapshot supersedes any not-yet-confirmed optimistic claim.
      setPendingIds(new Set());
    });

    socket.on("leaderboard:update", (rows) => setLeaderboard(rows));

    socket.on("presence:update", ({ online: count }) => setOnline(count));

    socket.on("block:claimed", ({ blockId, ownerId, name, color }) => {
      setBoard((prev) => {
        if (prev[blockId] === ownerId) return prev;
        const next = prev.slice();
        next[blockId] = ownerId;
        return next;
      });
      setOwners((prev) =>
        prev[ownerId]?.name === name && prev[ownerId]?.color === color
          ? prev
          : { ...prev, [ownerId]: { name, color } }
      );
      setPendingIds((prev) => {
        if (!prev.has(blockId)) return prev;
        const next = new Set(prev);
        next.delete(blockId);
        return next;
      });
      flagTransient(setPoppingIds, blockId, POP_DURATION_MS);

      if (ownerId !== session.id) {
        pushToast(name, color);
      }
    });

    socket.on("claim:rejected", ({ blockId, actualOwner }) => {
      setPendingIds((prev) => {
        if (!prev.has(blockId)) return prev;
        const next = new Set(prev);
        next.delete(blockId);
        return next;
      });
      if (actualOwner?.ownerId) {
        setBoard((prev) => {
          if (prev[blockId] === actualOwner.ownerId) return prev;
          const next = prev.slice();
          next[blockId] = actualOwner.ownerId;
          return next;
        });
        setOwners((prev) => ({
          ...prev,
          [actualOwner.ownerId]: { name: actualOwner.name, color: actualOwner.color },
        }));
      }
      flagTransient(setShakingIds, blockId, SHAKE_DURATION_MS);
    });

    socket.on("user:renamed", ({ id, name }) => {
      setOwners((prev) => (prev[id] ? { ...prev, [id]: { ...prev[id], name } } : prev));
      if (id === session.id) setMyName(name);
    });

    return () => {
      socket.disconnect();
      socket.off();
      socketRef.current = null;
      for (const handle of timeoutsRef.current) clearTimeout(handle);
      timeoutsRef.current.clear();
    };
  }, [session?.token, session?.id, flagTransient, pushToast]);

  const claimBlock = useCallback((blockId) => {
    if (boardRef.current[blockId] != null || pendingIdsRef.current.has(blockId)) return;
    setPendingIds((prev) => new Set(prev).add(blockId));
    socketRef.current?.emit("block:claim", { blockId });
  }, []);

  const renameSelf = useCallback((name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    socketRef.current?.emit("user:rename", { name: trimmed });
  }, []);

  const claimedCount = board.reduce((count, owner) => (owner != null ? count + 1 : count), 0);

  return {
    board,
    owners,
    online,
    leaderboard,
    connectionStatus,
    myName,
    pendingIds,
    poppingIds,
    shakingIds,
    toasts,
    claimedCount,
    claimBlock,
    renameSelf,
  };
}
