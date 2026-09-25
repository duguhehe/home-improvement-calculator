# Stage 10 monetization, analytics, and performance

## Safe defaults and configuration

All optional commercial systems fail closed. `THIRD_PARTY_KILL_SWITCH=true`, `ANALYTICS_MODE=disabled`, `ANALYTICS_INGESTION_ENABLED=false`, `AFFILIATE_MODE=disabled`, and `ADS_MODE=disabled` are the checked-in defaults. No provider, merchant, ad network, partner identifier, production domain, or legal entity is selected in source control.

The supported local modes are:

- `disabled`: no optional event request, commercial link, ad slot, or third-party script;
- `mock`: local/test evidence only, with no provider request;
- `first_party`: the future same-origin analytics adapter, which additionally requires the global kill switch to be off, ingestion to be enabled, a matching origin, and explicit analytics consent.

Invalid or incomplete configuration fails closed. The local mock route is available only in `local` and `testing` and is `noindex`.

## Analytics contract and privacy boundary

`resources/data/analytics-event-dictionary.json` is the code-owned schema, version `1.0.0`. It defines 13 events, their purpose, required and allowed fields, consent category, aggregate 90-day retention class, ownership, and sampling rule. Both the TypeScript adapter and Laravel ingestion service validate the same contract.

The payload boundary rejects unknown events, schema mismatches, extra fields, invalid values, oversized payloads, raw measurements, raw inputs, results, project names, free text, share/owner tokens, email, address, IP, full referrers, browser storage, user/project identifiers, and arbitrary properties. Server ingestion derives calculator/formula identity from the published catalog rather than trusting a client-supplied formula version. Stored rows remain event-level and minimized; exports are aggregate only.

Consent is a necessary first-party preference stored under the versioned key `calculator_consent_v1`. Missing, rejected, expired-policy, or withdrawn consent blocks optional events and hides optional commercial modules. Accept and Reject have equal controls, remain keyboard accessible, and can be changed through Privacy choices. Withdrawal stops subsequent events and removes only project-owned keys prefixed `calculator_analytics_`.

## Commercial components

Affiliate destinations are approved configuration entries and must use HTTPS with no sensitive query parameter. The component supplies a visible disclosure, external-link explanation, and `rel="sponsored nofollow noopener"`. Missing or invalid destinations render nothing. The mock destination prevents navigation and records only the stable destination key and coarse page category.

The provider-neutral ad registry allows only end-of-content calculator, guide, and hub placements. Each mock slot reserves 180 CSS pixels. The registry rejects placement near input/results, the calculate action, validation or errors, Project actions, print/share/private surfaces, and blocking interstitials. Disabled mode renders no slot or empty placeholder.

## Aggregate reporting and retention

`/admin/analytics` and `/admin/analytics/export` require an authorized administrator and always return private/no-store responses. Reports aggregate by day, calculator, and category and include views, starts, successes, validation failures, Project additions, shopping-list views, print/share actions, affiliate clicks, and conversion ratios. Filters are bounded; CSV cells beginning with spreadsheet formula characters are prefixed safely. Empty data is explicit.

`php artisan analytics:prune` removes event rows older than 90 days by default and bounds an override to 1–365 days. The scheduler runs it daily.

## Public cache policy

Only explicit public GET routes—home, hubs, guides, sitemap, and robots—are eligible. Query-bearing states, calculator interactions, Project/owner/share-management pages, admin pages, and personalized or cookie-setting responses bypass public caching. Cache keys contain only the clean path, a generation token, safe application configuration, and feature modes; they never contain consent, tokens, sessions, or project data.

Publishing/unpublishing or changes to calculators, categories, guides, rule sets, materials, packages, redirects, sources, and internal links advance the generation token. Cache failures bypass safely without executing a controller twice. Responses have an ETag and bounded surrogate TTL. Edge/Cloudflare configuration remains Stage 12 work.

## Performance method and budgets

`resources/data/performance-budgets.json` version `1.0.0` sets repeatable production-bundle budgets and lab targets. `npm run performance:validate` checks entry points, at least eight dynamic imports, gzip sizes, and the absence of runtime external script/import/stylesheet references.

The `local`/`testing` layout enables a non-networked `PerformanceObserver` evidence hook that exposes LCP, cumulative layout shift, and the longest available Event Timing duration as temporary DOM data attributes. It is inactive in production. Browser evidence uses a 360-pixel viewport on local loopback with production Vite assets, no network/CPU throttling, and both disabled and local-mock feature modes. These are lab measurements, not production field p75 data. Production LCP/INP/CLS p75 remains unavailable until a real deployment and consent policy exist.

The application has no web font files or public content images in the critical path. The SVG logo is inline and dimensioned. Calculator and Project features are lazy dynamic entries. Commercial mocks make zero third-party requests; no preload or preconnect is added for an undecided provider.
