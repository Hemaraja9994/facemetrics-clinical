// Minimal keyword search over reference/ (file-based retrieval for the knowledge base).
// Usage: npm run ref -- "nasolabial angle"
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const q = process.argv.slice(2).join(" ").toLowerCase().split(/\s+/).filter(Boolean);
if (!q.length) { console.log('Usage: npm run ref -- "search terms"'); process.exit(0); }
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(md|txt)$/.test(f) && files.push(p); } };
walk("reference");
const hits = [];
for (const f of files) {
  readFileSync(f, "utf8").split(/\n/).forEach((line, i) => {
    const l = line.toLowerCase();
    const score = q.reduce((s, t) => s + (l.includes(t) ? 1 : 0), 0);
    if (score) hits.push({ f, i: i + 1, score, line: line.trim() });
  });
}
hits.sort((a, b) => b.score - a.score).slice(0, 25).forEach((h) => console.log(`${h.f}:${h.i}  ${h.line.slice(0, 160)}`));
