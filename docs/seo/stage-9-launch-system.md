# Stage 9 SEO launch system

## Intentional index

The launch index is code-bounded by `config/seo.php` and published through CMS records. It contains one home page, 20 approved calculators, five category hubs, and five guides: 31 canonical URLs. Adding a CMS record does not add it to the launch registry or sitemap. A future expansion requires its own stage approval and evidence.

All indexable paths are lowercase and use the trailing-slash canonical policy, except the root `/`. `APP_URL` supplies the origin. Query-string calculator states retain the clean canonical and emit `noindex, follow`; admin, preview, Project, share, dev, health, and liveness surfaces remain outside the sitemap and are noindex or disallowed as appropriate.

## Content and ownership

- CMS records own titles, descriptions, headings, structured editorial blocks, publication state, review fields, and curated link records.
- `config/seo.php` owns the fixed launch set, canonical hub/guide routes, category grouping, and private crawl boundaries.
- TypeScript remains the only executable calculator formula source. SEO content and PHP do not calculate results.
- Guide diagrams are validated structured content rendered as accessible HTML/CSS figures. They do not recalculate or imply construction drawings.
- Editorial review dates and notes are explicit fields. Seeded launch content is not assigned a fabricated author or reviewer.

## Structured data

Structured data is assembled from visible page data and encoded with JSON-safe escaping:

- home: `WebSite`;
- hubs: `BreadcrumbList` and `CollectionPage` with an `ItemList` matching visible calculator cards;
- calculators: `BreadcrumbList` and `WebApplication` without invented offers, prices, ratings, or reviews;
- guides: `BreadcrumbList` and `WebPage`. `Article` is intentionally withheld until real authorship/review identity is available.

FAQ, Organization, author, review, rating, offer, and price properties are not emitted without confirmed visible data.

## Linking, sitemap, and retired URLs

Home links to all five hubs and five guides. Each hub links its calculator set and guide. Each calculator has one parent hub, two to five related calculators, one guide, and a next-step calculator. Guides link back into the relevant calculator workflow. The sitemap uses the same validated launch registry and includes only published, indexable canonical records.

Active redirects must be internal, single-hop, cycle-free, and end at an indexable canonical. Unknown paths return 404. A path may return 410 only when deliberately added to the code-owned `gone_paths` registry; no production tombstone is invented in Stage 9.

## Integrity gate

Run:

```bash
php artisan seo:validate
```

The command validates launch counts and coverage, publication/index state, metadata and H1 presence, canonical uniqueness and route resolution, substantive hub/guide blocks, inbound links, calculator relationship coverage, redirect destinations, private-path exclusion, structured-data serialization, and exact sitemap parity. It exits nonzero on drift.
