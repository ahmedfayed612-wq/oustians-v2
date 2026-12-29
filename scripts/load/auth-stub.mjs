/**
 * Stands in for the sign-in service during a load test. The session token is
 * the user's id, so it must only ever run next to an invented database.
 *   node scripts/load/auth-stub.mjs [port]
 */
import { createServer } from "node:http";

let calls = 0;
createServer((req, res) => {
  if (req.url === "/calls") return res.end(String(calls));
  calls++;
  const id = /session_token=([0-9a-f-]{36})/.exec(req.headers.cookie ?? "")?.[1];
  const at = new Date().toISOString();
  const body = id && {
    session: { id, token: id, userId: id, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString(), createdAt: at, updatedAt: at },
    user: { id, email: `${id}@load.test`, name: "Load Test", emailVerified: true, createdAt: at, updatedAt: at },
  };
  // A real sign-in service across a network takes a moment.
  setTimeout(() => res.setHeader("content-type", "application/json").end(JSON.stringify(body || null)), 15);
}).listen(Number(process.argv[2] ?? 4100), "127.0.0.1");
