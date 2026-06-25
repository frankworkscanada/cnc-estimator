/**
 * The GeometryFeatures contract — the typed input the estimator consumes: a part's
 * bounding box, volume, surface area, fill ratio, hole inventory, minimum internal
 * radius, an inertia-based process signature, and a geometry fingerprint.
 *
 * Produced by a geometry extractor (e.g. an OCCT B-rep reader); any extractor that
 * emits this shape works. Bump SCHEMA_VERSION on any breaking change.
 */

export const GEOMETRY_SCHEMA_VERSION = 1;

/** Invariant shape-vector component names, parallel to `Fingerprint.vector`. */
export const FINGERPRINT_VECTOR_KEYS = [
  "prop_mid", // mid bbox dim / max dim
  "prop_min", // min bbox dim / max dim
  "fill_ratio", // part vol / bbox vol
  "r_plane", // planar surface-area fraction
  "r_cylinder", // cylindrical surface-area fraction
  "r_cone", // conical surface-area fraction
  "ortho_plane_ratio", // axis-aligned planar fraction (prismatic-ness)
  "mom_r1", // I1 / I3 (rotation-invariant inertia signature)
  "mom_r2", // I2 / I3
  "hole_density_norm", // min(hole_count, 64) / 64
  "fineness", // min internal radius / max dim
] as const;

export interface Scale {
  /** Absolute size — deliberately NOT in the invariant fingerprint vector. */
  volume_mm3: number;
  surface_area_mm2: number;
  bbox_mm: { x: number; y: number; z: number };
  max_dim_mm: number;
  min_dim_mm: number;
}

export interface Shape {
  solid_count: number;
  fill_ratio: number;
  aspect_ratio: number;
  /** Principal moments of inertia, ascending [I1, I2, I3]. */
  principal_moments: [number, number, number];
  /** [I1/I3, I2/I3] — scale-invariant inertia signature. */
  moment_ratios: [number, number];
}

export interface Topology {
  /** Surface-area fraction by OCCT surface type: Plane, Cylinder, Cone, ... */
  surface_type_ratios: Record<string, number>;
  orthogonal_plane_ratio: number;
  /** Distinct planar-normal directions (antipodal-merged) — a milling-setup proxy. */
  distinct_normal_axes: number;
  /** Concave, near-full-revolution cylinders — actual holes/bores. */
  hole_count: number;
  /** ~half-revolution concave cylinders (split holes / slot walls). */
  concave_half_count: number;
  /** Small-sweep concave cylinders — internal rounds/blends. */
  concave_fillet_count: number;
  min_hole_radius_mm: number;
  max_hole_depth_mm: number;
  /** Tightest internal corner radius — a tool-access proxy for DFM. */
  min_internal_radius_mm: number;
}

export interface Sanity {
  unit_suspect: boolean;
  reason: string | null;
}

export interface Fingerprint {
  /** Stable hash of the geometry — the same part yields the same hash. */
  exact_hash: string;
  /** Dimensionless shape vector for nearest-neighbor similarity. */
  vector: number[];
  vector_keys: readonly string[];
}

export interface GeometryFeatures {
  schema_version: number;
  ok: boolean;
  source_file: string;
  runtime_s: number;
  warnings: string[];
  /** Present only when ok === false. */
  error?: string;
  error_type?: string;

  scale: Scale;
  shape: Shape;
  topology: Topology;
  sanity: Sanity;
  fingerprint?: Fingerprint;
}
