import express from "express";
import cors from "cors";
import { createSession } from "./identity.js";

const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const app = express();

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// No login: called with no token on first load (creates a user) or with a
// stored token on every subsequent load (validates + returns the same user).
app.post("/api/session", (req, res) => {
  const { token } = req.body || {};
  const session = createSession(typeof token === "string" ? token : undefined);
  res.json(session);
});

export default app;
