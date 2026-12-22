// Enforces the project rule: no frontend source file over 250 lines (all types, incl. CSS).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const MAX_LINES = 250;
const ROOTS = ["app", "components", "lib", "hooks", "features"];
const EXTENSIONS = new Set([".ts", ".tsx", ".css", ".mjs", ".js"]);

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (EXTENSIONS.has(extname(path))) yield path;
  }
}

const offenders = [];
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, "utf8").split("\n").length;
    if (lines > MAX_LINES) offenders.push(`${file}: ${lines} lines`);
  }
}

if (offenders.length > 0) {
  console.error(`Files over ${MAX_LINES} lines:\n  ${offenders.join("\n  ")}`);
  process.exit(1);
}
console.log(`All source files are within ${MAX_LINES} lines.`);
