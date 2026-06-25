# cnc-estimator

A CNC machining **cost and manufacturability (DFM) estimation engine**. It takes a
part's geometry features and returns a cost estimate — with a quantity-aware
breakdown and a confidence range — plus a manufacturability checklist. Written in
TypeScript with no runtime dependencies.

## What it does

- **Cost model** — material, machining (roughing + finishing + per-feature time),
  setup (amortized over quantity), and handling. Machining time is built from
  components rather than a single material-removal proxy.
- **DFM checklist** — part size, body count, material usage, internal radii,
  proportions, and holes; each returns a pass / warn / risk status with a short
  explanation.
- **Process classifier** — milling / turning / Swiss inferred from the geometry,
  with a confidence score.
- **Sourced constants** — rates, removal rates, and material properties are
  documented in [`CALIBRATION.md`](./CALIBRATION.md).

## Usage

```ts
import { buildQuote } from "./src/quote";
import type { GeometryFeatures } from "./src/geometry-features";

const features: GeometryFeatures = /* see fixtures/, or your own extractor */;
const result = buildQuote(features, { material: "alu-6061", quantity: 25 });

result.estimate?.unit_cad;   // 92.21
result.estimate?.drivers;    // [{ label, per_part_cad, formula }, ...]
result.dfm;                  // [{ id, label, status, detail }, ...]
result.lane;                 // "price" | "range" | "human"
```

## Input

The engine consumes a `GeometryFeatures` object — bounding box, volume, surface
area, fill ratio, hole inventory, minimum internal radius, an inertia-based process
signature, and a geometry fingerprint. The full shape is documented in
[`src/geometry-features.ts`](./src/geometry-features.ts). Features come from a
geometry extractor (for example, an OCCT B-rep reader); any extractor that emits
the contract works. The `fixtures/` folder contains real parts you can run directly.

## Demo

```bash
npm install
npm run demo
```

Prices the sample parts in `fixtures/` and prints process, confidence, lane, unit
price, and DFM result.

## Limits

- DFM is limited to what geometry can prove — it does not evaluate tolerances,
  GD&T, or surface finish (those require a drawing).
- Estimates are directional; the constants in `CALIBRATION.md` are starting values
  and should be calibrated against your own quotes.
- Process classification and the setup count are heuristics.

## License

MIT — see [`LICENSE`](./LICENSE).
