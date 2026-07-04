# BlockClaim

A real-time, multiplayer shared grid. Anyone who opens the site gets an
anonymous identity and can click a block to claim it forever — every connected
browser sees every claim instantly.

- **Frontend:** React 18 + Vite, plain CSS (no UI framework)
- **Real-time:** Socket.IO
- **Backend:** Node.js + Express
- **Database:** SQLite via `better-sqlite3`

## Architecture

```
                  ┌───────────────────────────┐
                  │        React client        │
                  │         (client/)          │
                  └─────────────┬──────────────┘
                                │
     1. POST /api/session ─────┤─────► returns { id, token, name, color }
        (once, on page load)   │       (server/src/server.js)
                                │
     2. Socket.IO connection,  │  client → server:  block:claim, user:rename
        auth: { token }        │  server → client:  board:snapshot, block:claimed,
        (held open for the     │    claim:rejected, leaderboard:update,
        life of the session)   │    presence:update, user:renamed
                                │  (server/src/socket.js)
                                ▼
                  ┌───────────────────────────┐
                  │   Express + Socket.IO      │
                  │        server/index.js     │
                  └─────────────┬──────────────┘
                                │ SQL (better-sqlite3, one shared file)
                                ▼
                  ┌───────────────────────────┐
                  │          SQLite            │
                  │      server/src/db.js      │
                  │   users table, blocks      │
                  │      table (600 rows)      │
                  └───────────────────────────┘
```

- `server/src/db.js` — schema + all SQL (only file that touches SQLite)
- `server/src/identity.js` — anonymous user creation, name/color generation
- `server/src/socket.js` — auth middleware + every Socket.IO event handler
- `server/src/server.js` — Express app (`/api/session` + health check)
- `server/index.js` — wires HTTP server + Socket.IO together, listens
- `client/src/hooks/useBlockClaimGame.js` — all client game state
- `client/src/hooks/useZoomPan.js` — pan/zoom/pinch for the board

## Why this stack

- **Socket.IO, not raw WebSockets** — automatic reconnection with backoff
  (what drives the "Reconnecting…" indicator), transport fallback when
  WebSockets are blocked, and named events (`block:claimed`, `user:renamed`,
  …) instead of hand-rolling a message-type field on raw frames.
- **SQLite, not Postgres/Mongo** — the entire dataset is 600 rows plus a
  handful of users; a networked DB server would be pure ops overhead for that.
  More importantly, SQLite serializes all writes to one file by default —
  that single-writer guarantee is *exactly* what makes the plain `UPDATE ...
  WHERE owner_id IS NULL` below race-safe with zero extra locking code. The
  trade-off is explicit: this stops being enough the moment there's more than
  one server process (see **How I'd scale this**).
- **Plain CSS, not a component library** — almost the entire UI is bespoke
  (600-cell grid, custom zoom/pan transforms, claim/shake animations); a
  library like MUI mostly saves time on forms/modals/nav, which this app
  barely has. Full control over class names and keyframes also made it
  straightforward to match the provided mockup closely.
- **React + Vite** — the board's state is 600 independent cells that update
  at different times; React's re-render model plus memoized `Block`
  components means only the cells that actually changed re-render, without
  hand-writing that diffing logic.
- **Express** — the whole HTTP surface is one POST route and a health check;
  nothing heavier was justified.

## Why the server is authoritative

The client never decides who owns a block — it sends an *intent* ("claim
block 42") and waits to be told what happened. Two people can click the same
block at nearly the same instant from browsers that have no way to coordinate
with each other; if each client just trusted its own click, both could end up
believing they own the same block, with no way to resolve that after the
fact. So ownership is decided in exactly one place — SQLite, via the server.
The client tints a block on click for instant feedback, but that tint is
provisional until the server confirms it.

## How the atomic UPDATE resolves simultaneous clicks

The one line that makes this race-safe (`server/src/db.js`):

```sql
UPDATE blocks SET owner_id = ?, claimed_at = ? WHERE id = ? AND owner_id IS NULL
```

SQLite serializes all writes to a file — two `UPDATE`s can never interleave.
When two claims for the same block land back to back:

1. The first `UPDATE` runs while `owner_id IS NULL` is still true, so it
   matches and writes. SQLite reports **1 row changed**.
2. The second runs immediately after, but `owner_id` is no longer `NULL` —
   the `WHERE` clause now matches **0 rows**. Nothing happens.

The server just checks which happened (`server/src/db.js`, `claimBlock`):

```js
export function claimBlock(blockId, ownerId) {
  const claimedAt = Date.now();
  const result = claimBlockStmt.run(ownerId, claimedAt, blockId);
  return result.changes === 1 ? { claimedAt } : null;
}
```

`changes === 1` → won the race, broadcast `block:claimed` to everyone.
`changes === 0` (`null`) → lost, so only that requester gets a private
`claim:rejected` with the real owner, and their client rolls its optimistic
tint back. There's no separate "check, then claim" step to race against —
checking and claiming are the same atomic statement.

## Snapshot + delta sync model

- **On every connection** (first connect or reconnect), the server sends
  `board:snapshot`: the full 600-entry board, every owner's name/color, the
  leaderboard, and the online count. It's a full resync, not a diff — it
  doesn't matter what was missed before this.
- **After that, only deltas**: `block:claimed`, `presence:update`,
  `leaderboard:update`, `user:renamed` — each a small patch to state the
  client already has, not a full re-send.
- **On reconnect**, nothing special is needed client-side — Socket.IO's
  default reconnect logic re-establishes the connection, which the server
  treats as new and sends a fresh snapshot automatically, making any missed
  deltas moot.

## Anonymous, persistent identity

No login, but identity must survive page reloads — via a server-issued
secret token, never a client-supplied id:

1. First load: client `POST`s `/api/session` with no token. Server creates a
   user (UUID id, random 32-byte token, `AdjectiveAnimal` name, a color from
   an evenly-spaced 16-hue palette), persists it, and returns `{ id, token,
   name, color }`.
2. Client stores `token` in `localStorage`, sends it on every future
   `/api/session` call and in the Socket.IO handshake (`auth: { token }`).
3. Server looks the token up in `users` on every request. A valid token
   returns the same identity; a missing/invalid one silently mints a new one.
4. Socket connections are authenticated the same way via `io.use(...)`
   middleware — no valid token, no connection. The server never trusts a
   client-supplied user id, only the token.

## Running it locally

```bash
# terminal 1 — backend (defaults to http://localhost:3002)
cd server && npm install && npm run dev

# terminal 2 — frontend (defaults to http://localhost:5173)
cd client && npm install && npm run dev
```

Open `http://localhost:5173`. If you change the server's port, set
`VITE_SERVER_URL` for the client. The SQLite file
(`server/blockclaim.sqlite`) is created and seeded with 600 unclaimed blocks
automatically on first boot.

## Testing the race manually

1. Start both servers.
2. Open the site in **two browser tabs** (ideally two different
   browsers/profiles, so you get two distinct anonymous identities).
3. Pick one unclaimed block and click it in both tabs **as close together in
   time as you can manage**.
4. Refresh both. You should see exactly **one** color on that block, agreeing
   in both tabs — never split, never reverted to unclaimed. The losing tab
   will have briefly shown its own tint, then snapped back with a shake, well
   before you even refresh.

## How I'd scale this

This works with one server process because in-memory state
(`io.sockets.sockets`, the leaderboard throttle timer) and SQLite's
single-writer lock are both local to that one process. More than one
instance breaks both assumptions — separate processes can't see each other's
sockets or share a file-level lock. To scale out:

- **Redis pub/sub for multi-instance fan-out** — with N instances behind a
  load balancer, a claim on instance A needs to reach clients on B and C too.
  [`@socket.io/redis-adapter`](https://socket.io/docs/v4/redis-adapter/)
  makes `io.emit(...)` publish to a Redis channel that every instance
  subscribes to and re-emits locally — no app code changes needed.
- **Move hot state to Redis** — the board and presence count are read/written
  on every connection and claim; SQLite's single-writer lock becomes a
  bottleneck across processes. A Redis hash with the same atomic
  conditional-write property (e.g. `HSETNX`-style claims) keeps the race-safe
  guarantee but makes it shared instead of per-file. SQLite (or a real
  relational DB) stays as the durable system of record behind it.
- **Horizontal Socket.IO with sticky sessions** — the load balancer needs
  sticky sessions (so a client's polling-transport requests keep hitting the
  same instance) or the deployment leans on WebSocket-only transport to avoid
  that requirement. The Redis adapter solves cross-instance broadcast, but
  each client-to-instance connection still needs to stay pinned.
