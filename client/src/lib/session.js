import { SERVER_URL } from "./config.js";

const TOKEN_KEY = "blockclaim_token";

// Memoized so concurrent callers (e.g. React StrictMode's double-invoked
// mount effect in dev) share one in-flight request instead of each reading
// localStorage before the other has written it back, which would mint two
// separate anonymous users for a single page load.
let sessionPromise = null;

// Anonymous, persistent identity: reuse the token from a previous visit if
// we have one, otherwise the server mints a brand new user.
export function bootstrapSession() {
  if (sessionPromise) return sessionPromise;

  sessionPromise = (async () => {
    const storedToken = localStorage.getItem(TOKEN_KEY);

    const res = await fetch(`${SERVER_URL}/api/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(storedToken ? { token: storedToken } : {}),
    });

    if (!res.ok) {
      throw new Error(`Session bootstrap failed: ${res.status}`);
    }

    const session = await res.json();
    localStorage.setItem(TOKEN_KEY, session.token);
    return session;
  })();

  return sessionPromise;
}
