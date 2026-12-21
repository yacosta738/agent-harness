# Backlink data sources

| Source              | Access and scope                         | Course confidence weight |
|---------------------|------------------------------------------|-------------------------:|
| DataForSEO          | Paid link index                          |                     1.00 |
| Direct verification | Existing known URL, binary evidence      |                     0.95 |
| Moz                 | API credentials, domain and page metrics |                     0.85 |
| Bing Webmaster      | Verified properties                      |                     0.70 |
| Common Crawl        | Public domain graph                      |                     0.50 |

Use owner exports first. Record source, date, limits and unit of measurement. Moz JSON-RPC at
api.moz.com/jsonrpc offers authority and link metrics. The source assumes 2,500 rows per month and
one request per ten seconds. Verify current quotas. Bing Webmaster data applies to authorized
properties. Common Crawl gives broad domain relationships without reliable anchor or page-level
detail. Direct checks confirm known links only. Inspect response, final URL, destination, anchor,
rel and placement, at most once per second per domain if allowed.

Deduplicate referring domains and retain conflicting observations. Keep authority scores
provider-specific. Account for incomplete coverage, crawl delay, large-site bias, geographic or
language skew and missing page-level context. Do not extrapolate index totals or treat absence as a
lost link. Consider paid coverage only for a material gap in competitor comparisons, anchor
distributions, recent changes or larger inventories. Estimate cost and obtain authorization. The
original provider scripts are absent.
