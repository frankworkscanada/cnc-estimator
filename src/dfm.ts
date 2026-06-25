/**
 * DFM (design-for-manufacturability) assessment — a fixed checklist of
 * geometry-provable checks. Each check returns a status (pass / warn / risk) and a
 * plain-English explanation. Limited to what geometry can prove; tolerances, GD&T,
 * and surface finish require a drawing.
 */
import type { GeometryFeatures } from "./geometry-features";

export type DfmStatus = "pass" | "warn" | "risk";
export interface DfmCheck {
  id: string;
  label: string;
  status: DfmStatus;
  detail: string;
}

export function assessDfm(f: GeometryFeatures): DfmCheck[] {
  const checks: DfmCheck[] = [];
  if (!f.ok) return checks;
  const s = f.scale, sh = f.shape, t = f.topology;

  if (f.sanity?.unit_suspect) {
    checks.push({
      id: "units", label: "Units", status: "risk",
      detail: f.sanity.reason ?? "Dimensions look off — verify the file's units before trusting the price.",
    });
  }

  const md = s?.max_dim_mm ?? 0;
  checks.push(md > 1000
    ? { id: "size", label: "Part size", status: "risk", detail: `Large part (${Math.round(md)} mm) — beyond most machine envelopes; limits shops and adds freight.` }
    : { id: "size", label: "Part size", status: "pass", detail: `Fits common machines (${Math.round(md)} mm longest side).` });

  const sc = sh?.solid_count ?? 1;
  checks.push(sc > 1
    ? { id: "bodies", label: "Bodies", status: "warn", detail: `${sc} separate solids — we'll quote each part, or the set as an assembly.` }
    : { id: "bodies", label: "Single body", status: "pass", detail: "One solid body — straightforward to fixture and machine." });

  const fill = sh?.fill_ratio ?? 1;
  checks.push(fill < 0.15
    ? { id: "fill", label: "Material usage", status: "warn", detail: `Low fill (${Math.round(fill * 100)}%) — most of the stock is machined away; near-net stock could cut cost.` }
    : { id: "fill", label: "Material usage", status: "pass", detail: `Healthy stock-to-part ratio (${Math.round(fill * 100)}% fill).` });

  const r = t?.min_internal_radius_mm ?? 0;
  checks.push(r > 0 && r < 1.0
    ? { id: "radii", label: "Internal radii", status: "risk", detail: `Tight internal radius (${r} mm) forces a very small tool — slow, and possibly infeasible below ~0.5 mm.` }
    : { id: "radii", label: "Internal radii", status: "pass", detail: r > 0 ? `Internal corners are tool-reachable (min ${r} mm).` : "No tight internal corners detected." });

  const ar = sh?.aspect_ratio ?? 0;
  checks.push(ar >= 8
    ? { id: "proportions", label: "Proportions", status: "warn", detail: `Very slender (aspect ${Math.round(ar)}:1) — thin parts deflect under tooling; chatter and tolerance risk.` }
    : { id: "proportions", label: "Proportions", status: "pass", detail: `Stable proportions (aspect ${ar.toFixed(1)}:1).` });

  const holes = t?.hole_count ?? 0;
  const rHole = t?.min_hole_radius_mm ?? 0;
  const dHole = t?.max_hole_depth_mm ?? 0;
  checks.push(holes > 0 && rHole > 0 && dHole / (2 * rHole) > 6
    ? { id: "holes", label: "Holes", status: "warn", detail: `Deep hole (depth/dia ${(dHole / (2 * rHole)).toFixed(1)}) — deep-hole drilling needs special tooling and adds time.` }
    : { id: "holes", label: "Holes", status: "pass", detail: holes > 0 ? `${holes} hole${holes === 1 ? "" : "s"}, routine depths.` : "No holes." });

  return checks;
}
