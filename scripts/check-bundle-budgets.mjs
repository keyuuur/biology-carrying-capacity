import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const assetsDirectory = join(process.cwd(), "dist", "assets");
if (!existsSync(assetsDirectory)) {
  throw new Error("Build output is missing. Run the production build first.");
}

const files = readdirSync(assetsDirectory);
const initialScript = files.find((file) => /^index-.*\.js$/.test(file));
const habitatScripts = files.filter((file) => /^HabitatCanvas-.*\.js$/.test(file));
if (!initialScript || habitatScripts.length !== 1) {
  throw new Error("Expected one initial script and one lazy habitat script.");
}

function gzipBytes(file) {
  return gzipSync(readFileSync(join(assetsDirectory, file))).byteLength;
}

const initialGzip = gzipBytes(initialScript);
const habitatGzip = habitatScripts.reduce((total, file) => total + gzipBytes(file), 0);
const habitatTransfer = habitatScripts.reduce(
  (total, file) => total + statSync(join(assetsDirectory, file)).size,
  0,
);

const budgets = [
  ["initial mission JavaScript", initialGzip, 150 * 1024],
  ["lazy habitat JavaScript", habitatGzip, 180 * 1024],
  ["total lazy habitat payload", habitatTransfer, 1024 * 1024],
];

for (const [label, actual, maximum] of budgets) {
  if (actual > maximum) {
    throw new Error(`${label} is ${actual} bytes; budget is ${maximum} bytes.`);
  }
  console.log(`${label}: ${actual} / ${maximum} bytes`);
}
