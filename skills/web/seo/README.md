# SEO · portable agent skills

Copy the complete seo directory into your agent's skills directory, for example .agents/skills/seo/.
Keep the top-level SKILL.md and its eight child directories together. If your client accepts only
flat specialist skills, copy the eight child directories directly into its skills directory instead.
Use one layout to avoid duplicate discovery. Restart or reload the skills list if required.

The entry point loads one workflow at a time. Each child also works independently. No symlinks,
package manager, background processes, credentials or paid services are required. The optional CLI
helpers use Python 3.9+ standard library only. Resolve script paths relative to the selected
specialist directory, keeping outputs in a fresh private workspace.

## Quick checks

- “Use seo to review this page's title and description. Give three options in the page language.”
- “Use seo to check the attached sitemap XML offline. Do not crawl.”
- “Use seo to prioritize internal links from this Search Console export. Keep the report local.”

The sitemap helper supports offline validation. Its three online modes require --online. The search
map renderer works offline. Autocomplete expansion requires --online and sends terms to Google.
Network use requires appropriate permissions and access. Optional tools must be available
separately. No automatic third-party integrations are configured.

English adaptations of course materials. Source acknowledgments and supplied license notices are
retained in the relevant directories. The super-agent references are condensed. Review original
terms before redistributing. No new distribution rights are asserted.
