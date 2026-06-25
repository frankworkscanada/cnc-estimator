/**
 * Orchestration: combine the classifier, DFM, and pricing into a single result,
 * and route it by confidence into a lane: price / range / human review.
 */
import type { GeometryFeatures } from "./geometry-features";
import { classifyProcess } from "./classifier";
import type { Classification } from "./classifier";
import { assessDfm } from "./dfm";
import type { DfmCheck } from "./dfm";
import { pricePart } from "./pricing";
import type { Estimate } from "./pricing";

export type Lane = "price" | "range" | "human";

export interface QuoteOpts { material?: string; quantity: number; }

export interface Dossier {
  ok: boolean;
  classification: Classification;
  dfm: DfmCheck[];
  estimate: Estimate | null;
  lane: Lane;
  reasons: string[];
}

export function buildQuote(f: GeometryFeatures, opts: QuoteOpts): Dossier {
  const classification = classifyProcess(f);
  const dfm = assessDfm(f);
  const reasons: string[] = [];
  let lane: Lane = "price";

  if (!f.ok) {
    lane = "human"; reasons.push("we couldn't read the geometry");
  } else if (f.sanity?.unit_suspect) {
    lane = "human"; reasons.push("dimensions/units look off");
  } else if ((f.shape?.solid_count ?? 1) > 1) {
    lane = "human"; reasons.push(`${f.shape.solid_count} separate bodies`);
  } else if ((f.scale?.max_dim_mm ?? 0) > 1500) {
    lane = "human"; reasons.push(`very large part (${Math.round(f.scale.max_dim_mm)} mm)`);
  } else if (classification.process === "unknown") {
    lane = "range"; reasons.push("process unclear from geometry");
  } else {
    const risk = dfm.some((x) => x.status === "risk");
    const big = (f.scale?.max_dim_mm ?? 0) > 1000;
    if (classification.confidence >= 0.7 && !risk && !big) {
      lane = "price";
    } else {
      lane = "range";
      if (risk) reasons.push("manufacturability risks flagged");
      if (classification.confidence < 0.7) reasons.push("low process confidence");
      if (big) reasons.push("large part");
    }
  }

  const estimate = lane === "human"
    ? null
    : pricePart(f, {
        material: opts.material,
        quantity: opts.quantity,
        process: classification.process === "unknown" ? "milling" : classification.process,
        confidence: classification.confidence,
      });

  return { ok: f.ok, classification, dfm, estimate, lane, reasons };
}
