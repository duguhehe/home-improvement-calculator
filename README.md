# Home-improvement calculator foundation

This repository is an English-language website that helps people plan materials, quantities, and costs for home-improvement projects. The launch catalog contains 20 calculators composed from the versioned `linear_equal_spacing_v1`, `coverage_package_v1`, `fastener_grid_v1`, and `layer_volume_v1` families, plus five project hubs and five measurement guides. Strict TypeScript remains the calculation source of truth; Laravel owns SSR, CMS content, projects, and SEO.

## Required local software

- PHP 8.4 with `curl`, `dom`, `fileinfo`, `mbstring`, `openssl`, `pdo_mysql`, and `zip`
- Composer 2
- Node.js 24 LTS with npm
- MySQL 8.4 LTS
- Redis 7 or newer

The production runtime is Laravel behind Nginx and PHP-FPM on Ubuntu, with MySQL and Redis. Infrastructure provisioning and deployment remain Stage 12 work.

## First-time setup

```bash
composer install
cp .env.example .env
php artisan key:generate
npm ci
php artisan migrate:fresh --seed
npm run build
```

The example environment contains local-only placeholder values. Set `APP_NAME` and `APP_URL` for the current environment, and replace all database or service credentials outside source control. The default application configuration expects MySQL and Redis. For an isolated test run, PHPUnit selects in-memory SQLite, array cache/session, and a synchronous queue.

Optional local MySQL and Redis services can be started with:

```bash
docker compose up -d
```

## Development

Run the Laravel and Vite development processes in separate terminals:

```bash
php artisan serve
npm run dev
```

## CMS administration

Stage 6 adds a server-rendered administration area at `/admin`. No administrator is seeded. After running migrations, provision an account interactively so the password is hidden and does not enter shell history:

```bash
php artisan admin:create
```

Choose `reader`, `editor`, or `publisher`; publication remains a separate permission. Calculator publication fails closed unless the database content, sources, versioned rule sets, and deterministic TypeScript-owned manifest agree. Re-run the CMS-aware integrity gate after content or code changes:

```bash
php artisan calculators:validate
```

When Calculator Core TypeScript, definitions, formulas, or rule seeds change, regenerate the checked-in manifest with `npm run calculators:manifest` and review the versioned catalog/seed migration before deployment. The manifest includes source-file fingerprints; a missing or stale artifact blocks publication. Deploy the matching code, manifest, migrations, and seed data together, then run `php artisan calculators:validate` before opening publication. Do not manually edit the manifest or put executable formulas in CMS records.

The intentional indexable launch surface is:

- `/` — server-rendered launch directory
- 20 canonical calculator routes registered in the code-owned calculator manifest
- `/fence/`, `/deck/`, `/drywall/`, `/flooring-tile/`, and `/outdoor-materials/` — curated calculator hubs
- five canonical routes below `/guides/` — substantial measurement and planning guides
- `/sitemap.xml` and `/robots.txt` — crawl directives generated from the published launch registry
- `/up` — framework liveness probe
- `/health` — controlled database/cache readiness checks

After any publishing, metadata, internal-link, redirect, or route change, run `php artisan seo:validate`. It fails closed on launch-count drift, missing metadata, noncanonical paths, orphaned pages, broken CMS links, unsafe redirects, structured-data serialization, and sitemap mismatch.

Stage 10 adds provider-neutral, consent-aware analytics contracts, commercial-placement controls, aggregate funnel reporting, and safe public-page caching. Every optional integration is disabled by default and remains behind `THIRD_PARTY_KILL_SWITCH`. Validate the versioned event dictionary, destinations, placements, and fail-closed defaults with `php artisan monetization:validate`; validate production asset budgets after `npm run build` with `npm run performance:validate`. No third-party provider is configured in source control.

In `local` and `testing` environments only, `/__dev/calculator-preview` exposes a `noindex` generic shell backed by the Stage 1 dummy golden fixture. It is infrastructure evidence, not a production calculator, and is not registered in production.

## Quality checks

```bash
composer format:check
php artisan migrate:fresh --seed
php artisan test
npm run format:check
npm run lint
npm run typecheck
php artisan calculators:validate
php artisan seo:validate
php artisan monetization:validate
php artisan security:validate
php artisan accessibility:validate
php artisan release:validate
npm run test
npm run build
npm run performance:validate
composer audit
npm audit --audit-level=high
```

CI runs the same installation, migration, formatting, linting, calculator-catalog validation, testing, type-checking, build, and dependency-audit gates on Ubuntu with MySQL 8.4 and Redis.

## Repository boundaries

- Laravel owns HTTP routing, Blade SSR, persistence, SEO, editorial systems, authorization, queues, and operations.
- The TypeScript Calculator Core is the only calculation source of truth.
- Do not put formulas in PHP, Blade, Alpine expressions, database expressions, or editorial content.
- Product UI, public content, code, tests, and documentation are written in English.
- Do not commit `.env`, credentials, generated dependencies, local databases, logs, or production data.

See [docs/CONVENTIONS.md](docs/CONVENTIONS.md) and [docs/adr](docs/adr) before extending the foundation.
Calculator formula contracts, assumptions, precision, warnings, sources, and fixtures are documented in [docs/calculators/fence-post-spacing.md](docs/calculators/fence-post-spacing.md), [docs/calculators/flooring-box.md](docs/calculators/flooring-box.md), [docs/calculators/drywall-screw.md](docs/calculators/drywall-screw.md), and [docs/calculators/paver-base.md](docs/calculators/paver-base.md).
