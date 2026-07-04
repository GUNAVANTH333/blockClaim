import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const db = new Database(path.join(__dirname, "..", "blockclaim.sqlite"));
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    token TEXT UNIQUE,
    name TEXT,
    color TEXT,
    created_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS blocks (
    id INTEGER PRIMARY KEY,
    owner_id TEXT NULL REFERENCES users(id),
    claimed_at INTEGER NULL
  );
`);

const TOTAL_BLOCKS = 600;

function seedBlocks() {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM blocks").get();
  if (count > 0) return; // already seeded on a previous boot

  const insert = db.prepare("INSERT INTO blocks (id) VALUES (?)");

  // db.transaction batches all inserts into a single commit: much faster
  // than 600 individual writes, and atomic (all rows or none on failure).
  const insertMany = db.transaction((ids) => {
    for (const id of ids) insert.run(id);
  });

  const ids = Array.from({ length: TOTAL_BLOCKS }, (_, i) => i); // 0..599
  insertMany(ids);
  console.log(`Seeded ${TOTAL_BLOCKS} blocks`);
}

seedBlocks();

// ---------- users ----------

const insertUserStmt = db.prepare(
  "INSERT INTO users (id, token, name, color, created_at) VALUES (?, ?, ?, ?, ?)"
);

export function createUser({ id, token, name, color }) {
  insertUserStmt.run(id, token, name, color, Date.now());
  return { id, token, name, color };
}

const getUserByTokenStmt = db.prepare("SELECT * FROM users WHERE token = ?");

export function getUserByToken(token) {
  return getUserByTokenStmt.get(token); // undefined if no match
}

const renameUserStmt = db.prepare("UPDATE users SET name = ? WHERE id = ?");

export function renameUser(id, name) {
  renameUserStmt.run(name, id);
}

const getUserCountStmt = db.prepare("SELECT COUNT(*) AS count FROM users");

export function getUserCount() {
  return getUserCountStmt.get().count;
}

// ---------- blocks ----------

const claimBlockStmt = db.prepare(
  "UPDATE blocks SET owner_id = ?, claimed_at = ? WHERE id = ? AND owner_id IS NULL"
);

// The WHERE owner_id IS NULL guard is what makes this atomic: if two claims
// for the same block run back to back, only the first UPDATE matches a row
// (changes === 1); the second matches nothing (changes === 0) because the
// guard is already false by the time it runs.
export function claimBlock(blockId, ownerId) {
  const claimedAt = Date.now();
  const result = claimBlockStmt.run(ownerId, claimedAt, blockId);
  return result.changes === 1 ? { claimedAt } : null;
}

const getBlockOwnerStmt = db.prepare(`
  SELECT blocks.owner_id AS ownerId, users.name, users.color
  FROM blocks
  LEFT JOIN users ON blocks.owner_id = users.id
  WHERE blocks.id = ?
`);

export function getBlockOwner(blockId) {
  return getBlockOwnerStmt.get(blockId);
}

const getSnapshotStmt = db.prepare("SELECT id, owner_id AS ownerId FROM blocks ORDER BY id");

// Returns a plain 600-length array: index = blockId, value = ownerId or null.
export function getSnapshot() {
  return getSnapshotStmt.all().map((row) => row.ownerId);
}

const getOwnersMapStmt = db.prepare(`
  SELECT DISTINCT users.id, users.name, users.color
  FROM users
  JOIN blocks ON blocks.owner_id = users.id
`);

// Only users who own at least one block: enough for the client to render
// owner tooltips/leaderboard entries from the snapshot without waiting on
// individual block:claimed events.
export function getOwnersMap() {
  const map = {};
  for (const row of getOwnersMapStmt.all()) {
    map[row.id] = { name: row.name, color: row.color };
  }
  return map;
}

const getLeaderboardStmt = db.prepare(`
  SELECT users.id, users.name, users.color, COUNT(blocks.id) AS count
  FROM blocks
  JOIN users ON blocks.owner_id = users.id
  GROUP BY users.id
  ORDER BY count DESC
  LIMIT 10
`);

export function getLeaderboard() {
  return getLeaderboardStmt.all();
}

export default db;
