# Stage 11 release candidate checklist

Release decision: PASS

This is a local Stage 11 release-candidate gate, not production deployment approval. The medium items below have explicit owners and decisions and must be resolved before the relevant Stage 12 launch action.

## Application

- [x] All routes are inventoried; state-changing routes use non-GET methods, CSRF, authorization, and required throttles.
- [x] Controllers and services preserve Laravel/TypeScript ownership boundaries.
- [x] All 20 calculators have independent spot checks, 79 passing golden fixtures, correct browser mount keys, and representative formula-family browser calculations.
- [x] The release is reproducible from locked Composer/npm dependencies and documented commands.

## Database

- [x] Fresh migration and seed pass on a disposable database.
- [x] Migration indexes and foreign keys are reviewed and covered by the full PHP suite.
- [x] The final migration rollback and forward migration were exercised only on a disposable target.
- [x] Backup checksum, restore, record counts, and post-restore validators were demonstrated.
- [x] Seeders create no user, Project, share secret, analytics event, or production data.

## Security

- [x] Authentication, authorization, CSRF, session, cookies, rate limits, admin boundaries, and private Project/share access pass.
- [x] CSP uses nonces and does not allow unsafe inline scripts/styles; common security headers pass.
- [x] XSS escaping, SQL/query boundaries, mass assignment, upload absence, analytics ingestion, affiliate/ad destination, and route exposure checks pass.
- [x] Composer and npm dependency audits pass. Gitleaks is unavailable locally and remains mandatory in closeout CI; the local tracked-file and secret-pattern scans returned no prohibited artifact or credential pattern.
- [x] No secret, credential, token, database dump, production data, generated dependency, or machine path is tracked.

## Accessibility

- [x] Keyboard-only navigation has no observed trap and has visible focus.
- [x] Skip links, landmarks, heading order, labels, descriptions, errors, and live regions pass static, automated, and browser checks.
- [x] Consent controls, calculator forms, Project workflows, print view, and admin analytics are usable.
- [x] Color is not the only signal and practical tested targets are at least approximately 44 × 44 CSS pixels.
- [x] 360, 768, 1024, and 1440 px have no page-level horizontal overflow.

## SEO

- [x] Exactly 31 intended canonical URLs validate: 20 calculators, 5 hubs, 5 guides, and home.
- [x] Sitemap, robots, canonical, noindex/private surfaces, redirects, metadata, links, and 31 structured-data documents pass.
- [x] No SEO strategy, formula-result URL, thin page, or Stage 12 deployment behavior was added.

## Performance

- [x] Production bundle and lazy-loading budgets pass: 4,966 B initial JS gzip, 13,456 B initial CSS gzip, and 18,481 B largest lazy chunk.
- [x] Stage 10 controlled normal-4G lab evidence remains valid with no material bundle regression.
- [x] No third-party runtime script or commercial provider activation is present.
- [x] Production field p75 and true INP are not claimed without production RUM.

## Operations

- [x] `/up` and `/health` return 200 with application, database, and cache checks in the available disposable environment.
- [x] Queue configuration, failed-job persistence, the daily `analytics:prune` schedule, retention, and overlap protection are reviewed.
- [x] Logs and operational errors avoid secrets and full Project payloads.
- [x] Rollback and recovery steps identify exact targets and preserve the previous immutable artifact.
- [x] Stage 12 deployment, DNS, Cloudflare, production data, providers, and external accounts remain untouched.

## Known limitations

| Severity | Limitation                                                                                                                                         | Owner                      | Launch decision                                                                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Medium   | Final legal entity, privacy/consent wording, jurisdictions, and commercial disclosures are not confirmed.                                          | Product owner + legal      | Blocks enabling analytics, affiliate, ads, and public commercial launch; all modes and ingestion remain disabled and the kill switch remains on. |
| Medium   | Production field LCP/INP/CLS p75 is unavailable before deployment; Stage 10 evidence is controlled lab data and the interaction metric is a proxy. | Product owner + operations | Do not label lab data as field data; establish approved RUM only in Stage 12.                                                                    |
| Medium   | The final Stage 11 responsive matrix ran in Chromium 153; Chrome and Edge were installed but unavailable to the controlled browser interface.      | Release QA                 | Run final Chrome and Edge smoke tests before production traffic.                                                                                 |
| Medium   | Local MySQL, Redis, Docker, and gitleaks were unavailable. The local health run used SQLite and array cache.                                       | Release QA + operations    | A later authorized closeout CI must pass MySQL, Redis, gitleaks, and production-like health checks before a Stage 11 tag or Stage 12 deployment. |
