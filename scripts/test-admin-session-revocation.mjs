import assert from "node:assert/strict";
import { AdhkarStore } from "../workers/anwar-api-gateway/src/index.mjs";

const originalNow = Date.now;
let now = Date.UTC(2026, 10, 30, 12, 0, 0);
Date.now = () => now;

const revoked = new Map();
const statements = [];
const sql = {
  exec(statement, ...args) {
    statements.push(statement);
    if (/^\s*(?:CREATE TABLE|INSERT OR IGNORE|DROP TABLE)/i.test(statement)) {
      return { toArray: () => [] };
    }
    if (statement.startsWith("DELETE FROM revoked_admin_sessions WHERE expires_at <= ?")) {
      const cutoff = args[0];
      for (const [sidHash, row] of revoked) {
        if (row.expiresAt <= cutoff) revoked.delete(sidHash);
      }
      return { toArray: () => [] };
    }
    if (statement.startsWith("SELECT sid_hash FROM revoked_admin_sessions")) {
      const [sidHash, cutoff] = args;
      const row = revoked.get(sidHash);
      return { toArray: () => row && row.expiresAt > cutoff ? [{ sid_hash: sidHash }] : [] };
    }
    if (statement.startsWith("INSERT OR REPLACE INTO revoked_admin_sessions")) {
      const [sidHash, expiresAt, revokedAt] = args;
      revoked.set(sidHash, { expiresAt, revokedAt });
      return { toArray: () => [] };
    }
    throw new Error("Unexpected SQL in session revocation test: " + statement);
  }
};

const ctx = {
  storage: { sql },
  blockConcurrencyWhile(callback) { return callback(); }
};
const store = new AdhkarStore(ctx, {});
const makeRequest = (path, body) => new Request("https://adhkar.internal" + path, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body)
});

try {
  assert.ok(
    statements.some(statement => statement.includes("CREATE TABLE IF NOT EXISTS revoked_admin_sessions")),
    "the Durable Object creates a dedicated revocation table"
  );

  const sidHash = "a".repeat(64);
  const expiresAt = Math.floor(now / 1000) + 20 * 60;

  let response = await store.fetch(makeRequest("/session/check", { sidHash }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { valid: true }, "an unknown session is not revoked");

  response = await store.fetch(makeRequest("/session/check", { sidHash: "not-a-hash" }));
  assert.equal(response.status, 400, "session lookups reject malformed identifiers");

  response = await store.fetch(makeRequest("/session/revoke", {
    sidHash,
    expiresAt: Math.floor(now / 1000) + 20 * 60 + 31
  }));
  assert.equal(response.status, 400, "revocation records cannot outlive the maximum signed session window");

  response = await store.fetch(makeRequest("/session/revoke", { sidHash, expiresAt }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { revoked: true });
  assert.equal(revoked.has(sidHash), true, "only the supplied session digest is stored");

  response = await store.fetch(makeRequest("/session/check", { sidHash }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { valid: false }, "a revoked session is denied");

  response = await store.fetch(makeRequest("/session/check", { sidHash: "b".repeat(64) }));
  assert.deepEqual(await response.json(), { valid: true }, "revoking one session does not revoke another");

  now = (expiresAt + 1) * 1000;
  response = await store.fetch(makeRequest("/session/check", { sidHash }));
  assert.deepEqual(await response.json(), { valid: true }, "expired revocation records are safely pruned");
  assert.equal(revoked.has(sidHash), false, "expired revocation hashes are removed from SQLite state");

  response = await store.fetch(new Request("https://adhkar.internal/session/revoke", { method: "GET" }));
  assert.equal(response.status, 404, "internal session management rejects unapproved methods");

  console.log(JSON.stringify({
    kind: "admin-session-revocation",
    status: "PASS",
    checks: 10,
    storedValue: "SHA-256 session digest only",
    expiryCleanup: "PASS"
  }));
} finally {
  Date.now = originalNow;
}
