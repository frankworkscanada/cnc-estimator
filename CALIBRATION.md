# Calibration

The estimator's constants and where they come from. These are directional starting
values — calibrate them against your own quotes. Figures are in CAD; values from US
sources are converted at roughly 1.37 CAD/USD.

## Shop rate (`shopRateCad`, $/hr)

Billed job-shop rates. US mid-sized shops bill roughly $65–85/hr USD, i.e. about
$90–115/hr CAD. Turning runs ~20% below milling; Swiss is higher.

| process | value | notes |
|---|---|---|
| milling | 95 | mid-market 3-axis |
| turning | 80 | ~20% below milling |
| swiss | 115 | specialized |

## Machining time

| constant | value | notes |
|---|---|---|
| roughing MRR (aluminum) | 50,000 mm³/min | effective rate; scaled by material machinability. Peak aluminum roughing is far higher (10–50 in³/min); this is a conservative effective value. |
| finishing rate | 15,000 mm²/min | blended across pass types (fine contour ~1,500, facing ~60,000) |
| time per hole | 0.35 min | drill + positioning + tool change; ignores tapping/reaming and depth |

## Setup & overhead

| constant | value | notes |
|---|---|---|
| programming (per job) | 20 min | highly part-dependent |
| setup per orientation | 12 min | ~10–15 min typical |
| handling / inspection | 0.6 min + 0.05/hole (cap 4) | per part |
| minimum order | 75 | floors very small jobs |

## Materials

`machinability` is a cutting-rate multiplier relative to aluminum (higher = faster).
It tracks the published machinability index (free-machining 1212 steel = 100%):
aluminum ~1×, mild steel ~1.5–2× cut time, 4140 ~2–3×, 304 ~2.5–4×, titanium ~5–10×.

| material | machinability | $/kg (CAD) |
|---|---|---|
| Aluminum 6061 | 1.00 | 9 |
| Aluminum 7075 | 0.75 | 16 |
| Steel 1018 | 0.55 | 3.5 |
| Steel 4140 | 0.40 | 6 |
| Stainless 304 | 0.30 | 8 |
| Stainless 316 | 0.27 | 11 |
| Brass 360 | 1.10 | 13 |
| Delrin (acetal) | 1.40 | 7 |
| Titanium 6Al-4V | 0.15 | 55 |

Material prices are volatile — re-check before relying on them.

## Known limitations

- A single global roughing MRR; large parts are the most sensitive to it.
- Setup count is estimated by clustering planar face normals — a proxy that
  underestimates 5-axis and organic parts.
- Per-hole time is flat (no depth, tapping, or reaming).
- Finishing uses total surface area divided by one rate.

## Sources

- Shop rates — published 2025 machine-shop rate guides.
- Machinability index — Carbide Depot, Machining Doctor.
- Material removal rates — CNCCookbook, Harvey Performance.
- Material prices — Online Metals, MetalsDepot, and industry price guides (2025).
