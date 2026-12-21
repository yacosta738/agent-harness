# Core Web Vitals and measurement

| Metric                    | Good    | Needs improvement | Poor    |
|---------------------------|---------|-------------------|---------|
| Largest Contentful Paint  | ≤2.5 s  | >2.5–4 s          | >4 s    |
| Interaction to Next Paint | ≤200 ms | >200–500 ms       | >500 ms |
| Cumulative Layout Shift   | ≤0.10   | >0.10–0.25        | >0.25   |

Use the 75th percentile over a rolling 28-day field window. Separate mobile from desktop and URL
from origin data. All three must pass for a complete good assessment. Never substitute FID or infer
measured INP from a lab run.

Use CrUX, Search Console, PageSpeed Insights or first-party real-user monitoring for field evidence.
Use Lighthouse and DevTools to reproduce bottlenecks. Total Blocking Time is a lab clue. Distinguish
experimental soft navigation measurements from standard page loads. Verify tool availability,
including CrUX Vis, before promising a dashboard.

- LCP — split time into server response, resource discovery delay, download and render delay. Review
  caching, CDN, image size, priority, lazy loading and blocking resources.
- INP — isolate input delay, processing and presentation. Split tasks around 50 ms, simplify event
  handlers and DOM work, and defer competing third parties.
- CLS — reserve image, ad and embed space. Check fonts, late banners and layout-changing animation.

Prioritize poor metrics on important templates by affected traffic. Reproduce in the lab and monitor
field results after release. Use approved API connectors. Keep API keys out of examples, logs and
reports.
