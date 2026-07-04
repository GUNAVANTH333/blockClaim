import http from "http";
import { Server } from "socket.io";
import app from "./src/server.js";
import { registerSocketHandlers } from "./src/socket.js";

const PORT = process.env.PORT || 3002;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`BlockClaim server running on ${PORT}`);
});
