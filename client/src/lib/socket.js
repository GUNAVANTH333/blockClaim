import { io } from "socket.io-client";
import { SERVER_URL } from "./config.js";

export function createSocket(token) {
  return io(SERVER_URL, {
    auth: { token },
    autoConnect: false,
  });
}
