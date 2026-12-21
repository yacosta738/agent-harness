# Public map data alternatives

Use public map data for discovery and geocoding. These services do not measure Google Maps positions
or provide equivalent review data. Limit queries to approved public business details.

- Overpass — https://overpass-api.de/api/interpreter. Look up OpenStreetMap nodes, ways and
  relations around a coordinate. Select relevant amenity, shop, office, craft or healthcare tags.
  Request center coordinates, names and public contact tags. Deduplicate results and inspect missing
  attributes. See https://wiki.openstreetmap.org/wiki/Overpass_API.
- Geoapify — https://api.geoapify.com/v2/places. Choose a category, circle filter with longitude
  then latitude and radius in meters, and a result limit. Handle GeoJSON coordinates in
  longitude–latitude order. Use protected credentials and redact query strings. Confirm quota and
  attribution at https://apidocs.geoapify.com/docs/places/.
- Nominatim — https://nominatim.openstreetmap.org/search and /reverse for geocoding only. Use a
  genuine identifying client, cache results, avoid autocomplete and bulk discovery, and
  respect https://operations.osmfoundation.org/policies/nominatim/. Keep public requests serial and
  at most one per second or slower if required.

Log source, timestamp, radius and coverage. Back off on rate limiting and stop on persistent errors.
Include required attribution. Public coverage varies by geography. Never fill gaps with invented
businesses.
