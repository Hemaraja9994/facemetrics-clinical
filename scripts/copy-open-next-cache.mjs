import fs from "node:fs";
import path from "node:path";

/** Copy OpenNext prerender cache into Workers Static Assets (cdn-cgi/_next_cache). */
const root = process.cwd();
const src = path.join(root, ".open-next", "cache");
const dest = path.join(root, ".open-next", "assets", "cdn-cgi", "_next_cache");

if (!fs.existsSync(src)) {
  console.error("OpenNext cache not found. Run `npx opennextjs-cloudflare build` first.");
  process.exit(1);
}

fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
console.log(`Copied OpenNext cache to ${path.relative(root, dest)}`);
