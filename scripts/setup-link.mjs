// Creates a one-time password setup link for an existing, active user.
// Usage: node scripts/setup-link.mjs <email> <site-url> [--local]
// Only the SHA-256 hash of the token is stored in D1; the link is printed once.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const [email, site, flag] = process.argv.slice(2);
if (!email || !site || !/^[^\s@']+@[^\s@']+\.[^\s@']+$/.test(email)) {
  console.error("Usage: node scripts/setup-link.mjs <email> <site-url> [--local]");
  process.exit(1);
}
const token = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const e = email.toLowerCase();
const sql =
  `UPDATE setup_tokens SET used_at = datetime('now') WHERE email = '${e}' AND used_at IS NULL; ` +
  `INSERT INTO setup_tokens (token_hash, email, created_by, expires_at) SELECT '${hash}', email, 'cli', datetime('now', '+48 hours') FROM users WHERE email = '${e}' AND active = 1;`;
// Run Wrangler's JS entry point with Node directly so arguments are passed unmodified on every OS.
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));
execFileSync(process.execPath, [wrangler, "d1", "execute", "facemetrics", flag === "--local" ? "--local" : "--remote", "--command", sql], { stdio: ["ignore", "ignore", "inherit"] });
console.log(`${site.replace(/\/$/, "")}/setup#${token}`);
