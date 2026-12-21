# Geographic ranking grid

Use an odd square grid around an approved public location. Record the center, half-width, spacing,
language, device, keyword, provider, date and result depth. Typical course presets are 3×3 at 2 km,
5×5 at 3 km, 7×7 at 5 km by default, 9×9 at 8 km or 13×13 at 15 km.

For N points per side and half-width R use spacing 2R/(N−1). Offset each row and column from the
center. For short distances use latitude offset in degrees ≈ north km / 111.32 and longitude
offset ≈ east km / (111.32 × cos(center latitude in radians)). Use geodesic calculations for larger
regions or high latitudes. Check distances using Haversine. Avoid confusing square corners with a
circular boundary.

Run one approved query per point per keyword. Match by place ID or CID, then corroborated name and
address. Store coordinates, rank and competing businesses. Distinguish failed requests and absence
within depth. Report coverage. Share of Local Voice = 100 × top-three points / total grid points for
a complete scan. Label partial estimates and denominators clearly.

80–100% dominant, 60–79 strong, 40–59 moderate, 20–39 weak, below 20 limited. Add mean visible rank,
top-ten coverage, weak directions and competitor shares. Render a labeled heatmap with separate
bands for 1–3, 4–10, 11–20, lower, absent and unknown. Compare individual keywords before averaging.

Before paid use show grid dimensions, keyword count, total requests, current unit price, currency,
estimated total and maximum budget. For example, 49 points × 3 queries = 147 requests. Obtain
approval before spending.
