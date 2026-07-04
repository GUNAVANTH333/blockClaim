import {
  getUserByToken,
  claimBlock,
  getBlockOwner,
  getSnapshot,
  getOwnersMap,
  getLeaderboard,
  renameUser,
} from "./db.js";
import { sanitizeName } from "./identity.js";

const MIN_BLOCK_ID = 0;
const MAX_BLOCK_ID = 599;

const CLAIM_RATE_LIMIT = 10; // max claims per socket...
const CLAIM_RATE_WINDOW_MS = 1000; // ...per this many ms

const LEADERBOARD_THROTTLE_MS = 500;

function broadcastPresence(io) {
  io.emit("presence:update", { online: io.sockets.sockets.size });
}

// Trailing-edge throttle: collapses a burst of claims into one leaderboard
// broadcast every LEADERBOARD_THROTTLE_MS instead of one per claim.
let leaderboardTimer = null;
function scheduleLeaderboardBroadcast(io) {
  if (leaderboardTimer) return;
  leaderboardTimer = setTimeout(() => {
    leaderboardTimer = null;
    io.emit("leaderboard:update", getLeaderboard());
  }, LEADERBOARD_THROTTLE_MS);
}

function handleClaim(io, socket, payload) {
  const now = Date.now();
  socket.claimTimestamps = socket.claimTimestamps.filter(
    (t) => now - t < CLAIM_RATE_WINDOW_MS
  );
  if (socket.claimTimestamps.length >= CLAIM_RATE_LIMIT) {
    socket.emit("claim:rejected", {
      blockId: payload?.blockId,
      reason: "rate_limited",
    });
    return;
  }
  socket.claimTimestamps.push(now);

  const blockId = Number(payload?.blockId);
  if (!Number.isInteger(blockId) || blockId < MIN_BLOCK_ID || blockId > MAX_BLOCK_ID) {
    socket.emit("claim:rejected", {
      blockId: payload?.blockId,
      reason: "invalid_block",
    });
    return;
  }

  const user = socket.user;
  const result = claimBlock(blockId, user.id);

  if (result) {
    io.emit("block:claimed", {
      blockId,
      ownerId: user.id,
      name: user.name,
      color: user.color,
      claimedAt: result.claimedAt,
    });
    scheduleLeaderboardBroadcast(io);
  } else {
    socket.emit("claim:rejected", {
      blockId,
      reason: "already_claimed",
      actualOwner: getBlockOwner(blockId),
    });
  }
}

function handleRename(io, socket, payload) {
  const name = sanitizeName(payload?.name);
  if (!name) return;

  renameUser(socket.user.id, name);
  socket.user.name = name;
  io.emit("user:renamed", { id: socket.user.id, name });
  scheduleLeaderboardBroadcast(io)
}

export function registerSocketHandlers(io) {
  // Handshake auth: reject the connection outright if the token doesn't
  // resolve to a real user. The client is expected to have already called
  // POST /api/session to obtain one before connecting.
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    const user = typeof token === "string" ? getUserByToken(token) : undefined;
    if (!user) {
      next(new Error("unauthorized"));
      return;
    }
    socket.user = user;
    next();
  });

  io.on("connection", (socket) => {
    socket.claimTimestamps = [];

    socket.emit("board:snapshot", {
      board: getSnapshot(),
      users: getOwnersMap(),
      online: io.sockets.sockets.size,
    });
    // Leaderboard is otherwise only pushed after a claim, so a freshly
    // connected client would see an empty sidebar until the next claim.
    socket.emit("leaderboard:update", getLeaderboard());

    broadcastPresence(io);

    socket.on("block:claim", (payload) => handleClaim(io, socket, payload));
    socket.on("user:rename", (payload) => handleRename(io, socket, payload));

    socket.on("disconnect", () => {
      broadcastPresence(io);
    });
  });
}
