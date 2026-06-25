/**
 * Material table for the estimator. Directional figures (CAD) — pricing-model
 * inputs, not a procurement price list. See CALIBRATION.md for sources.
 *
 * `machinability` is a CUTTING-RATE multiplier relative to aluminum: higher =
 * cuts faster = less time. Titanium ~0.15 means ~7x the cut time of aluminum.
 * Clamped to [0.15, 1.4] in pricing.
 */
export interface Material {
  id: string;
  name: string;
  density_g_cm3: number;
  cost_per_kg_cad: number;
  machinability: number;
}

export const MATERIALS: Record<string, Material> = {
  "alu-6061":   { id: "alu-6061",   name: "Aluminum 6061",   density_g_cm3: 2.70, cost_per_kg_cad: 9,   machinability: 1.0 },
  "alu-7075":   { id: "alu-7075",   name: "Aluminum 7075",   density_g_cm3: 2.81, cost_per_kg_cad: 16,  machinability: 0.75 },
  "steel-1018": { id: "steel-1018", name: "Steel 1018",      density_g_cm3: 7.87, cost_per_kg_cad: 3.5, machinability: 0.55 },
  "steel-4140": { id: "steel-4140", name: "Steel 4140",      density_g_cm3: 7.85, cost_per_kg_cad: 6,   machinability: 0.4 },
  "ss-304":     { id: "ss-304",     name: "Stainless 304",   density_g_cm3: 8.00, cost_per_kg_cad: 8,   machinability: 0.3 },
  "ss-316":     { id: "ss-316",     name: "Stainless 316",   density_g_cm3: 8.00, cost_per_kg_cad: 11,  machinability: 0.27 },
  "brass-360":  { id: "brass-360",  name: "Brass 360",       density_g_cm3: 8.50, cost_per_kg_cad: 13,  machinability: 1.1 },
  "delrin":     { id: "delrin",     name: "Delrin (acetal)", density_g_cm3: 1.41, cost_per_kg_cad: 7,   machinability: 1.4 },
  "ti-6al4v":   { id: "ti-6al4v",   name: "Titanium 6Al-4V", density_g_cm3: 4.43, cost_per_kg_cad: 55,  machinability: 0.15 },
};

export const DEFAULT_MATERIAL = "alu-6061";
