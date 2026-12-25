import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Bundle the generated OpenNext worker so worker.js can import it as a separate module. */
const root = process.cwd();
const outdir = path.join(root, ".open-next", "bundled");
const destDir = path.join(root, "worker-dist");
const dest = path.join(destDir, "opennext-bundle.js");
const configPath = path.join(root, ".open-next", "wrangler-bundle.json");

fs.rmSync(outdir, { recursive: true, force: true });
fs.writeFileSync(configPath, JSON.stringify({
  name: "facemetrics-opennext-bundle",
  main: path.join(root, ".open-next", "worker.js"),
  compatibility_date: "2026-12-01",
  compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
}));

const result = spawnSync(
  "npx",
  ["wrangler", "deploy", "--dry-run", "--config", configPath, "--outdir", outdir],
  { cwd: root, stdio: "inherit" },
);
if (result.status !== 0) process.exit(result.status ?? 1);

const bundled = path.join(outdir, "worker.js");
if (!fs.existsSync(bundled)) {
  console.error("Wrangler did not write the OpenNext worker bundle.");
  process.exit(1);
}
fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(bundled, dest);
fs.copyFileSync(path.join(root, "worker.js"), path.join(destDir, "worker.js"));
console.log(`Wrote ${path.relative(root, destDir)}`);
