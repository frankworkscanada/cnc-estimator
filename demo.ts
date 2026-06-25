/**
 * Price the sample parts in fixtures/ with the engine. `npm run demo`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildQuote } from "./src/quote";
import type { GeometryFeatures } from "./src/geometry-features";

const dir = join(dirname(fileURLToPath(import.meta.url)), "fixtures");
const QTY = 25;
const pad = (s: unknown, n: number) => String(s).padEnd(n);
const padl = (s: unknown, n: number) => String(s).padStart(n);

console.log(
  pad("part", 20) + pad("process", 9) + padl("conf", 5) + "  " +
  pad("lane", 8) + padl("$/part @25", 12) + "  manufacturability",
);
console.log("-".repeat(80));

for (const file of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const f = JSON.parse(readFileSync(join(dir, file), "utf8")) as GeometryFeatures;
  const d = buildQuote(f, { quantity: QTY });
  const e = d.estimate;
  const flags = d.dfm.filter((c) => c.status !== "pass").length;
  console.log(
    pad(file.replace(".json", ""), 20) +
    pad(d.classification.process, 9) +
    padl(d.classification.confidence.toFixed(2), 5) + "  " +
    pad(d.lane, 8) +
    padl(e ? "$" + e.unit_cad.toFixed(2) : "—", 12) + "  " +
    (flags ? `${flags} to review` : "all checks pass"),
  );
}
