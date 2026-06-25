/**
 * Process classifier + confidence, over the GeometryFeatures contract.
 *
 * Two family scores (turning vs milling) from surface-type ratios, the inertia
 * signature, and slenderness, with asymmetric gates. Confidence is derived from
 * the margin between the two families.
 */
import type { GeometryFeatures } from "./geometry-features";

export type Process = "milling" | "turning" | "swiss" | "unknown";

export interface Classification {
  process: Process;
  confidence: number; // 0..1
  scores: { turning: number; milling: number; margin: number };
  note?: string;
}

export function classifyProcess(f: GeometryFeatures): Classification {
  const r = f.topology?.surface_type_ratios ?? {};
  const rCyl = r["Cylinder"] ?? 0;
  const rPlane = r["Plane"] ?? 0;
  const rCone = r["Cone"] ?? 0;

  const [m1, m2] = f.shape?.moment_ratios ?? [0, 0]; // I1/I3, I2/I3 (m1 <= m2 <= 1)
  const rotSym = m2;            // two largest moments similar -> ~1 (a body of revolution)
  const axisDistinct = 1 - m1; // smallest moment distinct -> ~1 (a clear spin axis)
  const aspect = f.shape?.aspect_ratio ?? 0;
  const fill = f.shape?.fill_ratio ?? 0;
  const ortho = f.topology?.orthogonal_plane_ratio ?? 0;
  const isSlender = aspect >= 3 ? 1 : 0;

  const turning = 0.45 * (rCyl + 0.5 * rCone)
                + 0.30 * (rotSym * axisDistinct)
                + 0.25 * isSlender;
  const milling = 0.40 * rPlane
                + 0.30 * ortho
                + 0.15 * fill
                + 0.15 * (1 - rCyl);
  const margin = Math.abs(turning - milling);
  const scores = { turning: round(turning), milling: round(milling), margin: round(margin) };

  const turningWins = turning >= 0.45 && turning - milling >= 0.08;
  const millingWins = milling >= 0.50 && milling - turning >= 0.08;

  if (!turningWins && !millingWins) {
    return { process: "unknown", confidence: 0, scores, note: "no clear process family" };
  }
  const confidence = clamp(0.5 + 0.8 * margin, 0, 1);

  if (turningWins) {
    const b = f.scale?.bbox_mm;
    const dims = b ? [b.x, b.y, b.z].sort((a, c) => a - c) : [0, 0, 0];
    const bar = dims[1] || 0;                    // median dim ~ bar-stock diameter
    const slender = bar > 0 ? (f.scale?.max_dim_mm ?? 0) / bar : 0;
    const swiss = bar <= 32 && slender >= 3 && rCyl >= 0.35;
    return { process: swiss ? "swiss" : "turning", confidence, scores };
  }
  return { process: "milling", confidence, scores };
}

function clamp(x: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, x)); }
function round(x: number) { return Math.round(x * 1000) / 1000; }
