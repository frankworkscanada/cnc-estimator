/**
 * Cost estimator. The shop rate is a billed rate that already includes shop
 * overhead and profit.
 *
 * Machining time is built from components rather than a single removal proxy:
 *   time = roughing(removed_volume / MRR)
 *        + finishing(surface_area / finish_rate)
 *        + features(hole_count x time_per_hole)
 *   (divided by material machinability, x a mild quantity learning curve)
 *
 * Setup (programming + fixturing per orientation) is a per-job cost amortized
 * across the quantity. Handling/inspection is a flat per-part term, and a minimum
 * order value floors very small jobs.
 *
 * Pure function of (features, material, quantity, process). Returns a point
 * estimate, a confidence-widened range, and the per-driver breakdown.
 */
import type { GeometryFeatures } from "./geometry-features";
import type { Process } from "./classifier";
import { MATERIALS, DEFAULT_MATERIAL } from "./materials";

export interface PricingConfig {
  /** Billed shop rate $/hr by process — already includes shop overhead + profit. */
  shopRateCad: Record<Process, number>;
  /** Aluminum baselines; scaled by material machinability. */
  roughingMrrMm3Min: number;     // bulk removal, mm^3/min
  finishingRateMm2Min: number;   // surface generated, mm^2/min
  timePerHoleMin: number;        // drill+position+tool-change per hole
  baseProgramMin: number;        // CAM programming per job
  setupPerOrientationMin: number;// fixturing per setup direction
  handlingBaseMin: number;       // deburr/measure/pack per part
  handlingPerHoleMin: number;
  handlingMaxMin: number;
  minOrderCad: number;
}

// Constants and their sources are documented in CALIBRATION.md.
export const DEFAULT_PRICING: PricingConfig = {
  shopRateCad: { milling: 95, turning: 80, swiss: 115, unknown: 95 },
  roughingMrrMm3Min: 50000,
  finishingRateMm2Min: 15000,
  timePerHoleMin: 0.35,
  baseProgramMin: 20,
  setupPerOrientationMin: 12,
  handlingBaseMin: 0.6,
  handlingPerHoleMin: 0.05,
  handlingMaxMin: 4,
  minOrderCad: 75,
};

export interface PriceDriver {
  label: string;
  per_part_cad: number;
  /** Human-readable derivation of this line's cost. */
  formula: string;
}

/** The intermediate values behind the estimate — surfaced in the "how this is
 * calculated" panel so the math is fully inspectable. */
export interface EstimateTrace {
  buy_to_fly: number;
  rough_min: number;
  finish_min: number;
  feature_min: number;
  machine_min: number;
  setup_min: number;
  part_mass_g: number;
  stock_mass_g: number;
  density_g_cm3: number;
  cost_per_kg_cad: number;
  machinability: number;
  shop_rate_cad: number;
}

export interface Estimate {
  unit_cad: number;
  total_cad: number;
  low_cad: number;
  high_cad: number;
  quantity: number;
  material: string;
  process: Process;
  setups: number;
  machine_min_per_part: number;
  drivers: PriceDriver[];
  confidence: number;
  trace: EstimateTrace;
}

export interface PriceOpts {
  material?: string;
  quantity: number;
  process: Process;
  confidence: number;
}

export function pricePart(f: GeometryFeatures, opts: PriceOpts, cfg: PricingConfig = DEFAULT_PRICING): Estimate {
  const mat = MATERIALS[opts.material ?? DEFAULT_MATERIAL] ?? MATERIALS[DEFAULT_MATERIAL];
  const qty = Math.max(1, Math.floor(opts.quantity || 1));
  const proc = opts.process;
  const rate = cfg.shopRateCad[proc] ?? cfg.shopRateCad.milling;

  const vol = f.scale?.volume_mm3 ?? 0;
  const area = f.scale?.surface_area_mm2 ?? 0;
  const fill = f.shape?.fill_ratio ?? 0.5;
  const holes = f.topology?.hole_count ?? 0;
  const mach = clamp(mat.machinability, 0.15, 1.4);

  // --- machining time (minutes per part), built from physics ---
  const btf = buyToFly(fill, proc);
  const removed = vol * (btf - 1);
  const tRough = removed / cfg.roughingMrrMm3Min;
  const tFinish = area / cfg.finishingRateMm2Min;
  const tFeatures = holes * cfg.timePerHoleMin;
  const machineMin = ((tRough + tFinish + tFeatures) / mach) * learning(qty);
  const machiningPerPart = (machineMin / 60) * rate;

  // --- material: you pay for stock, not the finished part ---
  const massKg = (vol * mat.density_g_cm3) / 1e6;
  const stockKg = massKg * btf;
  const materialPerPart = stockKg * mat.cost_per_kg_cad;

  // --- setup: per-job, amortized purely by /qty ---
  const setups = estimateSetups(f, proc);
  const setupTotalMin = cfg.baseProgramMin + setups * cfg.setupPerOrientationMin;
  const setupPerPart = ((setupTotalMin / 60) * rate) / qty;

  // --- handling/inspection: flat per part ---
  const handlingMin = Math.min(cfg.handlingBaseMin + cfg.handlingPerHoleMin * holes, cfg.handlingMaxMin);
  const handlingPerPart = (handlingMin / 60) * rate;

  let unit = materialPerPart + machiningPerPart + setupPerPart + handlingPerPart;
  let total = unit * qty;
  if (total < cfg.minOrderCad) {
    total = cfg.minOrderCad;
    unit = total / qty;
  }

  const spread = clamp(0.12 + (1 - opts.confidence) * 0.4, 0.1, 0.5);
  const drivers: PriceDriver[] = [
    {
      label: "Material",
      per_part_cad: round2(materialPerPart),
      formula: `${round2(stockKg * 1000)} g stock (${round2(massKg * 1000)} g part × ${round2(btf)} buy-to-fly) × $${mat.cost_per_kg_cad}/kg`,
    },
    {
      label: "Machining",
      per_part_cad: round2(machiningPerPart),
      formula: `${round2(machineMin)} min (rough ${round2(tRough)} + finish ${round2(tFinish)} + holes ${round2(tFeatures)}, ÷ machinability ${round2(mach)}) × $${rate}/hr`,
    },
    {
      label: "Setup",
      per_part_cad: round2(setupPerPart),
      formula: `${setupTotalMin} min (program + ${setups} setup${setups === 1 ? "" : "s"}) ÷ ${qty} parts × $${rate}/hr`,
    },
    {
      label: "Handling",
      per_part_cad: round2(handlingPerPart),
      formula: "deburr · inspect · pack, per part",
    },
  ];

  return {
    unit_cad: round2(unit),
    total_cad: round2(total),
    low_cad: round2(unit * (1 - spread)),
    high_cad: round2(unit * (1 + spread)),
    quantity: qty,
    material: mat.id,
    process: proc,
    setups,
    machine_min_per_part: round2(machineMin),
    drivers,
    confidence: opts.confidence,
    trace: {
      buy_to_fly: round2(btf),
      rough_min: round2(tRough),
      finish_min: round2(tFinish),
      feature_min: round2(tFeatures),
      machine_min: round2(machineMin),
      setup_min: setupTotalMin,
      part_mass_g: round2(massKg * 1000),
      stock_mass_g: round2(stockKg * 1000),
      density_g_cm3: mat.density_g_cm3,
      cost_per_kg_cad: mat.cost_per_kg_cad,
      machinability: round2(mach),
      shop_rate_cad: rate,
    },
  };
}

/** Stock-to-part ratio: low fill = more cut away. Clamped by process stock form. */
function buyToFly(fill: number, proc: Process) {
  const raw = 1 / Math.max(fill, 0.08);
  if (proc === "turning" || proc === "swiss") return clamp(raw, 1.1, 2.5); // bar stock, near-net
  return clamp(raw, 1.3, 4.0); // plate/block
}

/** Coarse setup count from the geometric tool-access directions. */
function estimateSetups(f: GeometryFeatures, proc: Process): number {
  if (proc === "turning") return 1;
  if (proc === "swiss") return 2;
  const axes = f.topology?.distinct_normal_axes ?? 2;
  return clamp(axes, 1, 4);
}

/** Mild per-part cycle-time improvement at volume (learning / batching). */
function learning(q: number) {
  const a: [number, number][] = [[1, 1.0], [10, 0.98], [25, 0.94], [50, 0.9], [100, 0.85], [250, 0.8]];
  if (q <= a[0][0]) return a[0][1];
  if (q >= a[a.length - 1][0]) return a[a.length - 1][1];
  for (let i = 0; i < a.length - 1; i++) {
    const [q1, e1] = a[i], [q2, e2] = a[i + 1];
    if (q >= q1 && q <= q2) return e1 + ((q - q1) / (q2 - q1)) * (e2 - e1);
  }
  return 1;
}

function clamp(x: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, x)); }
function round2(x: number) { return Math.round(x * 100) / 100; }
