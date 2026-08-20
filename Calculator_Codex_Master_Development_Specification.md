# Calculator Website — Codex Master Development Specification

> Status: Development baseline v1.0  
> Date: 2026-08-19  
> Audience: Codex implementation agents, reviewer, product owner  
> Language policy: product UI and public content are English; code, identifiers, comments, and documentation are English unless a short Chinese handoff note is explicitly required.

---

## 0. Document authority

This specification is the binding development baseline for the Calculator website. Codex must implement the product in stages and must not silently reinterpret product scope, replace the chosen stack, or optimize away product requirements.

If implementation reveals a conflict, Codex must:

1. stop at the current stage gate;
2. document the conflict, affected files, and user impact;
3. propose the smallest compliant change;
4. wait for an explicit product-owner decision before changing this specification.

The development priority is:

1. correct and explainable calculations;
2. excellent task completion on mobile;
3. indexable, useful SEO pages;
4. reusable calculator architecture;
5. project-level material planning and monetization.

---

# 1. Locked product decisions

## 1.1 Product positioning

The product promise is:

> **Plan materials, quantities and costs for your home improvement project.**

The search acquisition entry point is an individual **Calculator**. The long-term product is a **Project Estimator**.

The target user journey is:

> Measure → Calculate → Materials → Package Optimization → Cost → Shopping List → Save / Print / Share → Buy Materials / Find a Contractor

The site must not become a generic collection of disconnected formulas. Each useful calculator should be capable of feeding a project, material list, cost estimate, or next-step recommendation.

## 1.2 Launch scope

Launch approximately:

- 20 calculator pages;
- 5 category hub pages;
- 5 substantial guide pages;
- essential trust, legal, and utility pages.

Expected launch indexable footprint: approximately 30–35 high-value URLs, excluding essential company/legal pages where appropriate.

The research backlog contains 20 topic clusters and up to 443 potential calculator opportunities. **The 443 pages are an opportunity map, not a launch publishing target.** Expansion happens only after Search Console data provides evidence through impressions, queries, average positions, click-through rate, and demonstrated user demand.

## 1.3 Launch calculators

The following 20 calculators are locked for launch:

### Fence

1. Fence Post Concrete Calculator
2. Fence Post Spacing Calculator
3. Fence Picket Spacing Calculator
4. Privacy Fence Calculator

### Deck

5. Deck Screw Calculator
6. Deck Joist Calculator
7. Deck Footing Calculator

### Drywall

8. Drywall Screw Calculator
9. Drywall Mud Calculator
10. Drywall Tape Calculator
11. Ceiling Drywall Calculator

### Flooring and tile

12. Flooring Box Calculator
13. Flooring Waste Calculator
14. Underlayment Calculator
15. Tile Grout Calculator
16. Tile Box Calculator

### Landscape, insulation, and driveway

17. Paver Base Calculator
18. Paver Sand Calculator
19. Insulation Bags Calculator
20. Gravel Driveway Calculator

## 1.4 Four architecture prototypes

The four prototypes are not disposable demos. They become production calculators and prove the four reusable formula families:

| Prototype | Formula family | Capability proved |
| --- | --- | --- |
| Fence Post Spacing | `linear_equal_spacing_v1` | Linear geometry, maximum spacing, equalized result, post locations |
| Flooring Box | `coverage_package_v1` | Area, waste, coverage, whole-package rounding, cost |
| Drywall Screw | `fastener_grid_v1` | Surface geometry, framing/grid rules, perimeter/field fasteners |
| Paver Base | `layer_volume_v1` | Area × depth, compaction/waste, volume, density, bulk/bag packages |

## 1.5 Brand and domain

The public brand and production domain are configuration values until the product owner confirms them. Codex must use:

- `APP_NAME` for the brand;
- `APP_URL` for the canonical origin;
- environment-specific mail, analytics, affiliate, and ad configuration.

Do not hardcode a speculative brand or domain into templates, structured data, emails, asset URLs, or tests.

---

# 2. Locked technical architecture

## 2.1 Stack

| Layer | Required technology |
| --- | --- |
| Backend | Laravel 13, PHP 8.4 |
| Database | MySQL 8.4 LTS |
| Cache / queue / optional session | Redis |
| Rendering | Blade server-side rendering |
| Styling | Tailwind CSS 4 |
| Browser interaction | Alpine.js |
| Build | Vite |
| Calculator source of truth | TypeScript Calculator Core |
| Web server | Nginx + PHP-FPM on Ubuntu |
| Edge | Cloudflare DNS/CDN/WAF |
| PHP testing | PHPUnit |
| TypeScript testing | Vitest |

## 2.2 Architectural boundary

Laravel owns:

- routing and server-side rendering;
- CMS and administration;
- calculator/category/guide metadata;
- SEO, canonicals, structured data, sitemaps, redirects, and internal links;
- rule-source and material datasets;
- project persistence, share records, and printable views;
- analytics events received server-side where required;
- authorization, security, queues, scheduled jobs, and deployment health.

TypeScript Calculator Core owns:

- units and conversion;
- numeric parsing and validation;
- geometry primitives;
- formula execution;
- package optimization and whole-package rounding;
- cost calculation;
- warnings, assumptions, result precision, and result provenance;
- diagram/view-model data for calculator visualizations;
- deterministic shopping-list output.

The browser Calculator Core is the single calculation source of truth for v1. Laravel may validate payload shape and persist calculator inputs/results, but must not contain a second independently maintained copy of formulas.

## 2.3 Deliberate exclusions for v1

Do not introduce the following without a new architecture decision record:

- SPA or frontend framework replacement;
- microservices;
- Elasticsearch or OpenSearch;
- Kafka or another event bus;
- GraphQL;
- executable formulas stored in the database;
- arbitrary user-authored formulas;
- native mobile applications;
- AI-generated calculation answers;
- localization beyond the Imperial/Metric unit systems;
- premature monorepo complexity.

The Calculator Core must nevertheless be organized so it can later be extracted to `@homecalc/engine` without rewriting formula logic.

---

# 3. Non-negotiable engineering principles

## 3.1 Correctness and safety

- All physical calculations use SI base units internally.
- UI may accept and display Imperial or Metric units.
- Every conversion is explicit and tested.
- Package counts are integer-safe and use a documented rounding policy.
- Money uses integer minor units or an approved decimal-money representation; never binary floating-point arithmetic for final stored money.
- Each calculation result carries the formula version and applicable rules/material versions.
- Inputs outside a realistic safe range are rejected or warned; they are not silently clamped.
- Zero, negative, `NaN`, infinite, empty, and extreme values have explicit behavior.
- Result precision reflects real-world construction uncertainty; do not display meaningless decimal places.
- Calculators must expose assumptions and show how the result was derived.
- Safety-critical wording must tell the user to verify local codes, manufacturer instructions, site conditions, and professional requirements.

## 3.2 Reuse

- No calculator-specific formula may be embedded in a Blade template.
- No calculator page gets a forked copy of the common form, result, cost, shopping-list, or share system.
- New calculators are assembled from typed definitions, schema-driven fields, formula plugins, rule data, and reusable UI components.
- Calculator-specific UI is allowed only when the generic renderer cannot accurately express a needed input or visualization, and it must be isolated behind a registered component.

## 3.3 SEO quality

- A calculator page is a useful content page with a working tool, explanation, assumptions, examples, FAQ, related tools, and relevant guide links.
- No indexable empty pages, thin parameter pages, result-query pages, internal search pages, tag archives, filter combinations, or admin paths.
- Calculations run without requiring an account.
- Core explanatory content is SSR and available without JavaScript.
- Calculator interaction may require JavaScript, but the page must clearly explain this and remain crawlable.

## 3.4 Accessibility and mobile

- Target WCAG 2.2 AA.
- Full keyboard operation is required.
- Inputs have visible labels, descriptions, errors, and appropriate input modes.
- Results are announced through a restrained `aria-live` region.
- Color is never the only carrier of meaning.
- Minimum interactive target size is 44 × 44 CSS pixels where practical.
- The primary calculator flow is designed for a 360 px viewport first.

---

# 4. Target repository structure

Codex may add small supporting directories, but must preserve these boundaries:

```text
app/
  Console/Commands/
  DTO/
    Calculator/
    Project/
  Enums/
  Http/
    Controllers/
      Admin/
      CalculatorController.php
      CategoryController.php
      GuideController.php
      ProjectController.php
      ShareController.php
    Middleware/
    Requests/
  Jobs/
  Models/
  Policies/
  Providers/
  Services/
    CalculatorCatalogService.php
    InternalLinkService.php
    ProjectSnapshotService.php
    Seo/
    Sitemap/
  View/Components/

config/
  calculators.php
  monetization.php
  seo.php

database/
  factories/
  migrations/
  seeders/

resources/
  css/app.css
  js/
    app.ts
    calculator/
      bootstrap.ts
      contracts/
      core/
        cost/
        geometry/
        materials/
        packages/
        precision/
        rules/
        shopping-list/
        units/
        validation/
      formulas/
        linear-equal-spacing-v1.ts
        coverage-package-v1.ts
        fastener-grid-v1.ts
        layer-volume-v1.ts
      registry/
      renderers/
      visualizations/
      workers/
  views/
    layouts/
    components/
      calculator/
      seo/
      project/
    calculators/show.blade.php
    categories/show.blade.php
    guides/show.blade.php
    projects/
    admin/

routes/
  web.php
  console.php

tests/
  Feature/
  Unit/
  Browser/

tests-ts/
  core/
  formulas/
  fixtures/
  integration/

docs/
  adr/
  calculators/
  runbooks/
```

---

# 5. Domain model and database baseline

Migration filenames use Laravel timestamps. Table names below are the required semantic baseline.

## 5.1 Content and catalog

### `calculator_categories`

- `id`
- `name`
- `slug` unique
- `summary`
- `intro_html` or trusted structured content field
- `seo_title`
- `meta_description`
- `status` (`draft`, `published`, `archived`)
- `sort_order`
- `published_at`
- timestamps

### `calculators`

- `id`
- `calculator_category_id` foreign key
- `name`
- `slug` unique
- `short_description`
- `formula_key`
- `formula_version`
- `definition_key` unique
- `default_unit_system` (`imperial`, `metric`)
- `supported_unit_systems` JSON
- `status`
- `indexing_status` (`index`, `noindex`)
- `seo_title`
- `meta_description`
- `h1`
- `intro_html`
- `method_html`
- `assumptions_html`
- `example_html`
- `safety_html`
- `faq_json`
- `published_at`
- timestamps

The database holds editorial content and points to a typed calculator definition. It does not hold executable TypeScript or arbitrary formula expressions.

### `guides`

- `id`
- `calculator_category_id` nullable
- `title`
- `slug` unique
- `excerpt`
- `body_html` or approved structured content
- `seo_title`
- `meta_description`
- `status`
- `indexing_status`
- `published_at`
- timestamps

### `internal_links`

- `id`
- polymorphic `source`
- polymorphic `target`
- `relationship` (`related_calculator`, `related_guide`, `parent_hub`, `next_step`)
- `anchor_text`
- `sort_order`
- `is_active`
- timestamps

### `redirects`

- `id`
- `source_path` unique
- `destination_url`
- `http_status` limited to approved values, normally 301 or 308
- `is_active`
- `hit_count`
- timestamps

## 5.2 Materials, rules, packages, and cost

### `materials`

- `id`
- `key` unique
- `name`
- `category`
- `base_unit`
- `default_density_kg_m3` nullable
- `attributes_json`
- `status`
- timestamps

### `material_packages`

- `id`
- `material_id`
- `key` unique
- `name`
- `quantity_si`
- `quantity_unit`
- `units_per_package` nullable
- `default_price_minor` nullable
- `currency` nullable
- `region_code` nullable
- `valid_from` nullable
- `valid_to` nullable
- `source_id` nullable
- `version`
- `status`
- timestamps

### `rule_sources`

- `id`
- `name`
- `publisher`
- `source_type`
- `jurisdiction` nullable
- `url` nullable
- `citation_text`
- `retrieved_at` nullable
- `effective_at` nullable
- `expires_at` nullable
- `version`
- `status`
- timestamps

### `calculator_rule_sets`

- `id`
- `calculator_id`
- `key`
- `version`
- `rules_json`
- `source_id` nullable
- `region_code` nullable
- `effective_at` nullable
- `status`
- timestamps
- unique key on calculator, key, version, and region as appropriate

Rules are data, not executable code. TypeScript validates rule JSON against a versioned schema before use.

## 5.3 Projects and sharing

### `projects`

- `id` UUID/ULID public-safe identifier
- `user_id` nullable for future authenticated ownership
- `anonymous_token_hash` nullable
- `name`
- `unit_system`
- `currency`
- `region_code` nullable
- `status`
- `last_calculated_at` nullable
- timestamps

### `project_items`

- `id`
- `project_id`
- `calculator_id`
- `name`
- `position`
- `input_json`
- `result_json`
- `formula_key`
- `formula_version`
- `rule_set_versions_json`
- `material_versions_json`
- `calculated_at`
- timestamps

### `project_shopping_items`

- `id`
- `project_id`
- `material_key`
- `description`
- `quantity_si`
- `display_quantity`
- `display_unit`
- `package_key` nullable
- `package_count` nullable
- `unit_price_minor` nullable
- `total_price_minor` nullable
- `currency`
- `source_project_item_ids_json`
- timestamps

### `project_shares`

- `id` ULID
- `project_id`
- `token_hash`
- `permission` (`view` only in v1)
- `expires_at` nullable
- `revoked_at` nullable
- `last_accessed_at` nullable
- timestamps

## 5.4 Operational data

### `calculation_events`

Store only privacy-conscious, useful product analytics. At minimum:

- `id`
- `calculator_id`
- `anonymous_session_id` nullable and rotated
- `unit_system`
- `event_type`
- `input_shape_json` nullable and minimized
- `result_summary_json` nullable and minimized
- `referrer_group` nullable
- `country_code` nullable
- timestamps

Do not store sensitive free text, raw IP addresses beyond operational necessity, or full user project data in analytics events.

### Administration support

Implement admin users/roles using the smallest maintainable approach compatible with Laravel authorization. Include audit logging for editorial publication, formula metadata changes, material/rule changes, redirects, and settings.

---

# 6. TypeScript Calculator Core contract

## 6.1 Core types

Codex must define and export equivalent strict types:

```ts
type UnitSystem = 'imperial' | 'metric';

type FormulaRef = {
  key: string;
  version: string;
};

type VersionRef = {
  key: string;
  version: string;
  sourceId?: string;
};

type FieldError = {
  field: string;
  code: string;
  message: string;
};

type CalculationWarning = {
  code: string;
  severity: 'info' | 'caution' | 'critical';
  message: string;
  affectedField?: string;
};

type ResultMetric = {
  key: string;
  label: string;
  quantitySI: number;
  displayValue: string;
  displayUnit?: string;
  rawValue?: number;
  precisionPolicy: string;
};

type ShoppingListItem = {
  materialKey: string;
  label: string;
  requiredQuantitySI: number;
  displayQuantity: string;
  displayUnit: string;
  packageKey?: string;
  packageCount?: number;
  unitPriceMinor?: number;
  totalPriceMinor?: number;
  currency?: string;
};

type CalculationResult = {
  ok: boolean;
  calculatorKey: string;
  formula: FormulaRef;
  unitSystem: UnitSystem;
  metrics: ResultMetric[];
  shoppingList: ShoppingListItem[];
  steps: Array<{ label: string; expression?: string; value: string }>;
  assumptions: string[];
  warnings: CalculationWarning[];
  errors: FieldError[];
  visualization?: Record<string, unknown>;
  versions: {
    rules: VersionRef[];
    materials: VersionRef[];
  };
};
```

Production types may be richer, but may not remove version provenance, errors, warnings, assumptions, steps, metrics, and shopping-list output.

## 6.2 Formula plugin contract

Each formula plugin must:

- have a stable key and semantic version;
- declare a validated input schema;
- accept normalized SI values and validated rule/material data;
- be deterministic and side-effect free;
- return `CalculationResult` data, not HTML;
- not access the DOM, network, local storage, Laravel globals, or Alpine state;
- contain unit tests and golden fixtures;
- document rounding and boundary behavior.

## 6.3 Registry and definitions

A calculator definition binds:

- calculator key and public slug;
- input field schema;
- unit options and defaults;
- applicable formula plugin;
- rule/material keys;
- result renderer sections;
- visualization renderer key;
- shopping-list behavior;
- cost options;
- analytics event allowlist.

The public page loads only the definition and code needed for that calculator where practical.

## 6.4 Unit engine

Required initial quantities:

- length: mm, cm, m, in, ft;
- area: mm², cm², m², in², ft², yd²;
- volume: L, m³, ft³, yd³;
- mass: kg, lb, US ton where context requires;
- count/package;
- currency.

Conversions must be based on exact constants where exact relationships exist. UI parsing must support feet-and-inches through an explicit parser, including values such as `12 ft 6 in`, while rejecting ambiguous malformed strings.

## 6.5 Precision and rounding policies

Define named policies rather than ad hoc `toFixed()` calls, including:

- `whole_item_up`;
- `whole_package_up`;
- `length_practical`;
- `area_practical`;
- `volume_practical`;
- `currency_minor_unit`;
- `spacing_layout`;
- `percent_practical`.

Show the required amount and purchase amount separately whenever package rounding changes the result.

---

# 7. Prototype formula requirements

## 7.1 Fence Post Spacing Calculator

### URL

`/fence/fence-post-spacing-calculator/`

### Required inputs

- unit system;
- one or more fence-run segment lengths;
- maximum or target post spacing;
- layout mode: end posts included by default;
- optional reserved widths/segments for gates or fixed obstacles;
- optional fixed intermediate post positions in advanced mode.

### Baseline calculation

For each continuous free segment with length `L` and allowed maximum spacing `Smax`:

```text
interval_count = ceil(L / Smax)
actual_spacing = L / interval_count
intermediate_post_count = max(interval_count - 1, 0)
```

Endpoint posts are counted once per physical layout. Shared corners and connected segments must not be double-counted when the user marks them as shared.

### Results

- total post count;
- end/corner/intermediate post breakdown;
- interval count per segment;
- equalized actual spacing per segment;
- ordered post positions measured from the start of each segment;
- warning when reserved widths exceed segment length;
- simple top-down line visualization with dimension labels.

### Required tests

- exact multiple of maximum spacing;
- non-exact multiple requiring an additional interval;
- run shorter than maximum spacing;
- multiple connected segments with shared corner;
- gate/reserved width;
- Imperial/Metric equivalence;
- zero, negative, extreme, and malformed values.

## 7.2 Flooring Box Calculator

### URL

`/flooring/flooring-box-calculator/`

### Required inputs

- unit system;
- room geometry: rectangular rooms at minimum, multiple areas supported;
- optional excluded/open areas;
- waste percentage;
- coverage per box;
- optional price per box and currency.

### Baseline calculation

```text
net_area = sum(included_areas) - sum(excluded_areas)
required_area_with_waste = net_area × (1 + waste_percent / 100)
box_count = ceil(required_area_with_waste / coverage_per_box)
purchased_coverage = box_count × coverage_per_box
surplus_after_install = purchased_coverage - net_area
total_cost = box_count × price_per_box
```

### Results

- net floor area;
- waste allowance area;
- required coverage;
- boxes to buy;
- purchased coverage;
- expected surplus;
- optional total cost;
- shopping-list line.

### Required tests

- one room;
- multiple rooms;
- excluded area;
- exact package coverage;
- package round-up boundary;
- zero waste and common waste values;
- Imperial/Metric equivalence;
- missing/zero box coverage;
- money precision.

## 7.3 Drywall Screw Calculator

### URL

`/drywall/drywall-screw-calculator/`

### Required inputs

- unit system;
- installation type: wall, ceiling, or combined;
- surface dimensions or total surface area;
- openings/exclusions;
- sheet dimensions;
- framing spacing;
- field screw spacing;
- edge screw spacing;
- number of layers;
- optional package size and package price.

### Calculation requirements

The engine must estimate sheet layout and fastener lines using a documented grid model. It must distinguish field and edge fasteners so rule changes do not require a new page implementation. Shared sheet edges must not be blindly double-counted.

At minimum:

```text
net_surface_area = included_area - openings_area
estimated_sheet_count = ceil(net_surface_area / sheet_area), adjusted by layout policy
fasteners_per_sheet = edge_fasteners + field_fasteners - shared_edge_adjustment
required_screws = ceil(fasteners_per_sheet × estimated_sheet_count × layers × allowance_factor)
package_count = ceil(required_screws / screws_per_package)
```

The UI must label the answer as an estimate and expose the spacing assumptions. Rule defaults must be sourced and versioned, not presented as universally applicable building code.

### Results

- net drywall area;
- estimated sheets used for fastening model;
- screws before allowance;
- allowance quantity;
- screws required;
- packages required;
- cost if supplied;
- assumptions and local-code/manufacturer warning.

### Required tests

- wall and ceiling presets;
- standard and nonstandard sheet sizes;
- framing/spacing changes;
- multiple layers;
- openings;
- shared edge behavior;
- package rounding;
- Imperial/Metric equivalence;
- no framing lines possible because of invalid inputs.

## 7.4 Paver Base Calculator

### URL

`/pavers/paver-base-calculator/`

### Required inputs

- unit system;
- one or more surface shapes: rectangle first; circle and custom area may be added within the same definition;
- compacted base depth;
- compaction factor or preset;
- waste percentage;
- optional material density;
- optional bulk/package capacity and price.

### Baseline calculation

The product must clearly distinguish compacted finished volume from loose purchase volume.

```text
area = sum(shape_areas)
compacted_volume = area × compacted_depth
loose_volume = compacted_volume × compaction_factor
purchase_volume = loose_volume × (1 + waste_percent / 100)
mass = purchase_volume × density
package_count = ceil(purchase_volume / package_capacity)
```

If a selected preset defines compaction as a percentage rather than a multiplier, convert it through one documented convention and test it. Do not mix the two representations.

### Results

- project area;
- compacted base volume;
- loose volume before waste;
- purchase volume;
- estimated weight if density is known;
- bulk or bag/package quantity;
- estimated cost;
- shopping-list line;
- cross-section visualization showing pavers, bedding sand, base, and subgrade without implying site-specific engineering approval.

### Required tests

- rectangle;
- multiple areas;
- circle/custom area if enabled;
- depth conversions;
- compaction convention;
- waste;
- density and mass;
- package rounding;
- Imperial/Metric equivalence;
- unrealistic depth warning.

---

# 8. Launch calculator registry

These paths and primary formula families are the initial route baseline. A slug change requires a redirect.

| # | Calculator key | Public path | Primary formula family |
| ---: | --- | --- | --- |
| 1 | `fence_post_concrete` | `/fence/fence-post-concrete-calculator/` | layer/shape volume + package |
| 2 | `fence_post_spacing` | `/fence/fence-post-spacing-calculator/` | `linear_equal_spacing_v1` |
| 3 | `fence_picket_spacing` | `/fence/fence-picket-spacing-calculator/` | linear equal spacing |
| 4 | `privacy_fence` | `/fence/privacy-fence-calculator/` | composite linear materials |
| 5 | `deck_screw` | `/deck/deck-screw-calculator/` | fastener grid |
| 6 | `deck_joist` | `/deck/deck-joist-calculator/` | linear equal spacing + count |
| 7 | `deck_footing` | `/deck/deck-footing-calculator/` | grid/count + rule data |
| 8 | `drywall_screw` | `/drywall/drywall-screw-calculator/` | `fastener_grid_v1` |
| 9 | `drywall_mud` | `/drywall/drywall-mud-calculator/` | coverage package |
| 10 | `drywall_tape` | `/drywall/drywall-tape-calculator/` | linear joints + package |
| 11 | `ceiling_drywall` | `/drywall/ceiling-drywall-calculator/` | coverage package + sheet layout |
| 12 | `flooring_box` | `/flooring/flooring-box-calculator/` | `coverage_package_v1` |
| 13 | `flooring_waste` | `/flooring/flooring-waste-calculator/` | coverage/waste |
| 14 | `underlayment` | `/flooring/underlayment-calculator/` | coverage package |
| 15 | `tile_grout` | `/tile/tile-grout-calculator/` | joint geometry + coverage |
| 16 | `tile_box` | `/tile/tile-box-calculator/` | coverage package |
| 17 | `paver_base` | `/pavers/paver-base-calculator/` | `layer_volume_v1` |
| 18 | `paver_sand` | `/pavers/paver-sand-calculator/` | layer volume |
| 19 | `insulation_bags` | `/insulation/insulation-bags-calculator/` | coverage package + R-value rule data |
| 20 | `gravel_driveway` | `/gravel/gravel-driveway-calculator/` | layer volume + density/package |

Calculator definitions must document their exact formulas, defaults, sources, caveats, and fixtures in `docs/calculators/<calculator-key>.md` before the page passes its stage gate.

---

# 9. Public information architecture and SEO

## 9.1 Category hubs

Launch five broad user-intent hubs. The final naming may combine adjacent topics, but must cover all 20 calculators without creating thin orphan categories:

1. Fence Calculators
2. Deck Calculators
3. Drywall Calculators
4. Flooring & Tile Calculators
5. Outdoor Materials Calculators — pavers, gravel, and insulation must receive clear navigational placement even if insulation later becomes its own evidence-backed hub.

Preferred pattern:

`/<category>/`

Each hub includes:

- a clear category task statement;
- curated calculator cards;
- a recommended workflow/order;
- short material-planning education;
- guide links;
- FAQ only when it adds category-level value;
- breadcrumb and collection structured data where valid.

## 9.2 Launch guides

Create five substantial guides aligned with the launch clusters. Working topics:

1. How to Measure a Fence Project
2. How to Estimate Deck Materials
3. How to Measure Drywall for Walls and Ceilings
4. How to Calculate Flooring and Tile Waste
5. How to Estimate Paver, Gravel, and Base Materials

Working titles can be improved through keyword research, but guide intent cannot be replaced with five generic AI articles. Each guide must contain original diagrams, worked examples, calculation assumptions, and direct links into relevant calculators.

## 9.3 Calculator page template

Required page order:

1. breadcrumb;
2. H1 and concise benefit statement;
3. working calculator above the first major scroll on common mobile devices where practical;
4. result summary and next action;
5. visual explanation/diagram when useful;
6. how to use the calculator;
7. formula/method and assumptions;
8. worked example;
9. material/package and cost explanation;
10. limitations and safety/local-code notes;
11. relevant FAQ;
12. related calculators and parent hub;
13. relevant guide links;
14. editorial review/source information where appropriate.

Do not place an intrusive ad between a user input and its primary result.

## 9.4 Metadata and canonical rules

- Every published indexable page has one canonical URL using `APP_URL`.
- Lowercase, stable, trailing-slash URL policy must be consistent.
- Query-string result states canonicalize to the clean calculator URL and are normally `noindex` if separately renderable.
- Draft, preview, admin, search, share-management, and account utility pages are `noindex`.
- Shared project pages are `noindex` by default in v1.
- Pagination and archives are avoided unless they provide real navigational value.
- XML sitemaps include only canonical, published, indexable URLs.
- `lastmod` changes only for meaningful content changes.

## 9.5 Structured data

Use only schema types supported by the visible page content. Initial candidates:

- `WebSite` and `Organization` where identity data is confirmed;
- `BreadcrumbList`;
- `WebApplication` or `SoftwareApplication` only when properties accurately describe the calculator;
- `FAQPage` only when FAQs are visible and current search-engine policies permit the intended use;
- `Article` for substantial guides with real authorship/review data.

Never invent ratings, reviews, prices, authors, dates, or credentials for structured data.

## 9.6 Internal linking

Internal links are curated by task flow, not generated by simple keyword matching.

Each calculator must link to:

- its parent hub;
- 2–5 truly related calculators;
- at least one relevant guide;
- a logical next calculator or project action where applicable.

The project/shopping-list experience may link back to the calculator that produced each material line.

---

# 10. Frontend behavior and reusable components

## 10.1 Calculator shell

Create reusable components for:

- unit-system switcher;
- shape/area builder;
- feet-and-inches input;
- numeric input with inline unit selector;
- percentage input/presets;
- package size and price inputs;
- advanced-options disclosure;
- validation summary and inline error;
- primary result card;
- secondary metrics;
- calculation steps;
- assumptions/warnings;
- material shopping list;
- cost table;
- print/share/save controls;
- related calculators;
- visualization canvas/SVG container.

## 10.2 Calculation interaction

- Use an explicit Calculate button on first use.
- After a valid first calculation, lightweight recalculation may occur on input changes with debounce, provided results do not jump during partial entry.
- Preserve form state within the current session when navigating to a project and back.
- Unit-system switching converts existing values; it must not reinterpret unchanged digits under a different unit.
- Errors remain near the field and a summary focuses the first invalid input on submit.
- URL query parameters may prefill safe non-sensitive inputs for shareable examples, but must not create indexable result pages.

## 10.3 Visualizations

Use accessible SVG or HTML/CSS diagrams for precise calculator visuals. Do not use AI-generated images for dimensioned diagrams.

Visualization receives a typed view model from `CalculationResult`; it does not recalculate values. Include text equivalents for key dimensions and counts.

## 10.4 Print

Print view must include:

- project/calculator name;
- inputs and units;
- result summary;
- shopping list and cost;
- assumptions and warnings;
- formula/rule version or calculation date where helpful;
- canonical URL.

Navigation, forms, ads, and unrelated recommendations must be hidden in print CSS.

---

# 11. Project Estimator requirements

## 11.1 V1 project flow

Users can:

1. calculate without an account;
2. add a result to a project;
3. name and reorder project items;
4. edit an item by returning to its calculator with inputs restored;
5. combine material lines into a consolidated shopping list;
6. enter package prices where supported;
7. see subtotal and overall estimate;
8. print;
9. create a revocable read-only share link;
10. retain an anonymous project through a secure browser token.

Account creation is not required for the first useful calculation or anonymous project. Authentication can be added as an ownership/continuity layer without blocking launch.

## 11.2 Snapshot integrity

Every saved item stores its inputs, outputs, and formula/rule/material versions. A later formula update must not silently rewrite an old result.

When reopening an older item:

- show that it was calculated using an earlier version if relevant;
- offer an explicit recalculation;
- display the changed result before replacing the stored snapshot.

## 11.3 Shopping-list consolidation

Consolidate only materially compatible items. Do not combine lines merely because labels are similar.

Compatibility considers:

- material key;
- size/specification;
- package type;
- unit and conversion compatibility;
- regional/product attributes.

Maintain provenance from each consolidated line to contributing project items.

---

# 12. Administration and CMS

## 12.1 Admin capabilities

The admin interface must support:

- calculator/category/guide editorial content;
- draft, preview, publish, unpublish, and archive states;
- SEO title, description, canonical override only when permitted, and indexing status;
- FAQs with structured validation;
- curated internal links;
- material and package data;
- rule sources and rule-set versions;
- redirects;
- sitemap regeneration/inspection;
- site settings and confirmed identity data;
- audit logs;
- calculator health view showing definition/formula/content mismatches.

## 12.2 Protection

- Admin routes require authentication and authorization.
- Admin responses include `noindex, nofollow, noarchive`.
- Use CSRF protection, secure cookies, login throttling, and audit events.
- Sanitize or structurally validate rich content. Do not trust stored HTML by default.
- Publishing a calculator requires a known calculator definition and formula plugin version.

## 12.3 Publication checklist in CMS

A calculator cannot be published/indexed unless:

- definition exists;
- formula plugin and required rule/material versions resolve;
- required SEO fields are complete;
- method, assumptions, safety note, example, and related links exist;
- fixture tests are registered as passing in the release process;
- canonical route is unique.

---

# 13. Monetization, analytics, and privacy

## 13.1 Monetization order

V1 supports, in this order:

1. contextual affiliate links to relevant material/tool categories;
2. display advertising that does not disrupt calculation;
3. future contractor lead generation only after jurisdiction, consent, quality, and partner operations are ready.

Affiliate or commercial relationships must be disclosed. “Buy” links must not imply live price accuracy unless a live, timestamped source exists.

## 13.2 Placement restrictions

- No ad between input and the first result.
- No layout shift that moves the Calculate button or result during interaction.
- No misleading buttons styled like calculator controls.
- No affiliate recommendation that changes the mathematical result.
- No forced signup to reveal the primary result.
- No interstitial blocking return visits.

## 13.3 Analytics events

Define a versioned event dictionary, initially:

- `calculator_view`;
- `calculation_started`;
- `calculation_succeeded`;
- `calculation_validation_failed`;
- `unit_system_changed`;
- `advanced_options_opened`;
- `result_printed`;
- `result_shared`;
- `project_item_added`;
- `shopping_list_viewed`;
- `affiliate_link_clicked`;
- `guide_clicked`;
- `related_calculator_clicked`.

Analytics must not send raw project measurements, free text, or full calculation payloads to third parties by default. Define a consent policy appropriate to the production jurisdictions before enabling nonessential tracking.

---

# 14. Security, performance, and operations

## 14.1 Security baseline

- Laravel-supported password hashing and session security;
- CSRF for state-changing web requests;
- rate limits on auth, share creation, project mutation, and event ingestion;
- server-side validation for persisted JSON payload shape and size;
- output escaping and rich-content sanitization;
- Content Security Policy designed for the actual asset/analytics/ad providers;
- dependency and secret scanning in CI;
- no secrets in repository or browser bundles;
- share tokens generated with cryptographically secure randomness and stored hashed;
- production error pages do not expose stack traces or configuration.

## 14.2 Performance budgets

Targets on a representative mid-tier mobile device and normal 4G connection:

- LCP ≤ 2.5 s at the 75th percentile;
- INP ≤ 200 ms at the 75th percentile;
- CLS ≤ 0.1 at the 75th percentile;
- initial calculator JavaScript kept lean and code-split where useful;
- no render-blocking third-party ad/affiliate scripts in the critical calculator path.

Use SSR page caching where safe. Do not cache personalized/anonymous project pages publicly. Cache invalidation must respond to publishing, redirect, calculator metadata, material/rule, and internal-link changes.

## 14.3 Required operational endpoints

- Laravel `/up` or equivalent liveness endpoint;
- deeper `/health` endpoint with controlled dependency checks;
- queue worker monitoring;
- failed-job visibility;
- scheduled sitemap, cleanup, and integrity jobs;
- structured application logs with secret/PII redaction.

---

# 15. Testing strategy and release gates

## 15.1 TypeScript tests

Every formula and core subsystem requires:

- unit tests;
- boundary tests;
- dimensional-equivalence tests across Imperial/Metric;
- golden fixtures with independently verified expected answers;
- property/invariant tests where valuable, such as monotonic quantities and package round-up behavior;
- serialization compatibility tests for saved project snapshots.

Critical invariants include:

- required quantity never decreases when project size increases while all else is constant;
- purchase quantity is never below required quantity;
- package count is a nonnegative integer;
- conversions round-trip within documented tolerance;
- equalized spacing never exceeds the selected maximum, within tolerance;
- result contains the formula version.

## 15.2 PHP tests

At minimum:

- public route and canonical tests;
- published/draft/noindex visibility tests;
- sitemap inclusion/exclusion tests;
- structured data serialization tests;
- admin authorization tests;
- CMS publication validation tests;
- project create/update/share/revoke tests;
- anonymous token and ownership tests;
- snapshot version persistence tests;
- redirect tests;
- cache invalidation tests;
- health endpoint tests.

## 15.3 Browser tests

Cover the four prototypes on mobile and desktop:

- enter values and calculate;
- switch units without losing physical meaning;
- validation and focus behavior;
- update results;
- add to project;
- edit saved item;
- print layout smoke test;
- create and revoke share link;
- keyboard-only flow;
- JavaScript-disabled content/SEO smoke test.

## 15.4 Quality commands

Codex must establish project-appropriate scripts. Expected command families:

```bash
composer install
npm ci
php artisan migrate:fresh --seed
php artisan test
npm run typecheck
npm run test
npm run build
php artisan calculators:validate
php artisan seo:validate
```

Use Laravel Pint or the project-approved PHP formatter and ESLint/Prettier or equivalent for TypeScript. CI must fail on test, type, build, definition-integrity, or formatting failures.

---

# 16. Stage 0–12 implementation plan

Only one stage may be active at a time. Codex must complete the stated artifacts, tests, acceptance evidence, and handoff note before the next stage.

## Stage 0 — Foundation and executable skeleton

### Goal

Create a production-shaped but minimal repository that runs locally and in CI.

### Required work

- Bootstrap Laravel 13/PHP 8.4 project.
- Configure MySQL, Redis, Blade, Tailwind 4, Alpine, TypeScript, and Vite.
- Establish repository conventions, `.env.example`, code formatting, linting, PHPUnit, Vitest, and CI.
- Create public layout, header/footer, design tokens, error pages, `/up`, `/health` skeleton.
- Add initial architecture decision records:
  - ADR-001 SSR Laravel + browser TypeScript engine;
  - ADR-002 SI internal units;
  - ADR-003 database content vs code-owned formulas;
  - ADR-004 versioned calculation snapshots.
- Add placeholder routes only for home and health; do not build calculator pages yet.

### Acceptance gate

- Clean clone can install, migrate, test, typecheck, and build using documented commands.
- CI passes.
- No secrets or machine-specific absolute paths are committed.
- Responsive shell works at 360, 768, 1024, and 1440 px.

### Forbidden in this stage

- production calculator formulas;
- bulk content;
- admin packages chosen without justification;
- analytics/ad scripts.

## Stage 1 — Universal Calculator Engine Core

### Goal

Implement reusable typed infrastructure before any public calculator.

### Required work

- Unit engine and feet/inches parser.
- Geometry primitives for line, rectangle, circle, multi-area, and exclusions.
- Validation, safe ranges, precision, and rounding policies.
- Formula plugin interface and registry.
- Material, package, cost, shopping-list, assumptions, warnings, and provenance contracts.
- Result renderer/view-model boundary.
- Schema-driven field definitions and generic calculator shell in a non-indexed development route or component preview.
- Golden-fixture structure.
- `calculators:validate` command checking definition/formula/version integrity.

### Acceptance gate

- Core test suite covers conversions and invalid numeric states.
- A dummy fixture can pass through definition → normalization → formula → result renderer without DOM access in formula code.
- Bundle shows no server secrets and TypeScript is strict.
- Review confirms formula code has no HTML/DOM dependency.

### Forbidden in this stage

- hardcoding four prototypes into the generic core;
- storing executable expressions in MySQL;
- duplicating calculations in PHP.

## Stage 2 — Prototype 1: Fence Post Spacing

### Goal

Prove linear planning, equal spacing, multiple segments, and dimension visualization.

### Required work

- `linear_equal_spacing_v1` plugin.
- typed fence-post-spacing definition;
- production route and SSR explanatory content fixture;
- interactive form/results/visualization;
- formula documentation;
- unit, feature, browser, and accessibility tests;
- analytics adapter interface disabled by default.

### Acceptance gate

- Actual spacing never exceeds maximum spacing within tolerance.
- Shared endpoint/corner counting is correct.
- Imperial and Metric fixtures match.
- Page works at launch quality on 360 px mobile.
- No calculation exists in Blade/PHP.

## Stage 3 — Prototype 2: Flooring Box

### Goal

Prove coverage, waste, package rounding, exclusions, shopping list, and cost.

### Required work

- `coverage_package_v1` plugin;
- multi-room area builder and exclusions;
- package/cost engine integration;
- required vs purchased coverage display;
- shopping-list output;
- formula documentation and tests.

### Acceptance gate

- Box count is never fractional or below required coverage.
- Price math is minor-unit safe.
- Multiple rooms and excluded areas work.
- Shared generic components are reused; Stage 2 is not copied.

## Stage 4 — Prototype 3: Drywall Screw

### Goal

Prove grid/fastener rules, layer count, sourced presets, and caution messaging.

### Required work

- `fastener_grid_v1` plugin;
- versioned drywall fastening rule schema and seed data;
- wall/ceiling modes, framing, field/edge spacing, layers, and openings;
- method breakdown and rule-source display;
- package/cost integration;
- formula documentation and tests.

### Acceptance gate

- Rule defaults carry source/version provenance.
- Shared-edge adjustment is explicitly tested.
- The page does not claim universal code compliance.
- Invalid geometry/rule combinations fail clearly.

## Stage 5 — Prototype 4: Paver Base

### Goal

Prove layer volume, compacted/loose distinction, density, bulk/bag purchase, and cross-section visualization.

### Required work

- `layer_volume_v1` plugin;
- compaction convention and presets;
- volume, mass, package, cost, and shopping-list output;
- cross-section visualization;
- formula documentation and tests.

### Acceptance gate

- Compacted, loose, and purchase volumes are clearly different and correct.
- Depth conversion and compaction fixtures pass.
- Density is optional and never silently invented when absent.
- All four formula families now conform to one plugin/result contract.

## Stage 6 — CMS and administration

### Goal

Replace code-only editorial fixtures with a safe, publishable content system without moving formulas into the database.

### Required work

- Migrations/models for categories, calculators, guides, internal links, redirects, materials, packages, sources, and rule sets.
- Admin authentication/authorization.
- CRUD, preview, publication workflow, audit logs, sanitization/structured content validation.
- Publication integrity checks.
- Sitemap and redirect management baseline.
- Seed/migration path that preserves the four prototype pages.

### Acceptance gate

- Draft pages cannot leak into sitemap or public indexable routes.
- Admin is noindex and access controlled.
- Publishing fails when definition/formula/source dependencies are missing.
- Four prototypes render from CMS editorial data while formulas remain code-owned.

## Stage 7 — Project Estimator

### Goal

Turn disconnected calculator sessions into a material-planning product.

### Required work

- Project, item, shopping-list, and share migrations/models/services.
- Anonymous secure project token.
- Add/edit/remove/reorder calculator results.
- Versioned snapshots.
- Compatible shopping-list consolidation and cost roll-up.
- Print view.
- Read-only share link and revocation.
- Project privacy/noindex rules.

### Acceptance gate

- User can complete the end-to-end journey across at least two different prototype calculators.
- Old snapshots are not silently recalculated.
- Share token is hashed and revocable.
- No public cache leakage of project data.

## Stage 8 — Complete the 20 launch calculators

### Goal

Implement the remaining 16 calculators through reuse, not copy/paste.

### Required work for each calculator

- definition and route;
- formula composition/plugin extension only where genuinely necessary;
- documented inputs, formulas, defaults, sources, precision, and limitations;
- independently checked fixtures;
- SSR page content;
- result, visualization where useful, shopping list, and project integration;
- related links;
- unit, integration, and smoke tests.

### Acceptance gate

- Registry contains exactly the 20 approved launch calculators.
- Every calculator passes `calculators:validate`.
- Every calculator has at least three normal fixtures plus boundary/error coverage appropriate to its risk.
- No unexplained duplicate formula implementation.
- All calculators support both Imperial and Metric unless an explicit documented physical reason prevents it.

### Forbidden in this stage

- adding unrelated calculators to inflate page count;
- loosening tests to make formulas pass;
- publishing generic filler content.

## Stage 9 — SEO launch system, hubs, and guides

### Goal

Produce the intentional 30–35 URL launch footprint and validate crawl/index behavior.

### Required work

- five hubs and five guides;
- calculator content completion;
- title/meta/H1/canonical/breadcrumb/internal-link system;
- structured data with validation;
- XML sitemaps and robots rules;
- 404/410/redirect policy;
- Open Graph/social metadata;
- SEO integrity command `seo:validate`;
- content/source/editorial review fields where appropriate.

### Acceptance gate

- Crawl of staging finds no orphan launch page, broken internal link, duplicate canonical, missing title/H1, or indexable thin utility page.
- Sitemap contains only intended published canonical pages.
- Approximate indexable launch footprint remains within the agreed scope.
- Guides contain useful examples/diagrams and are not templated filler.

### Forbidden in this stage

- bulk generation of the 443-opportunity backlog;
- indexable URL parameters or result pages;
- fake FAQ/review/schema data.

## Stage 10 — Monetization, analytics, and performance

### Goal

Add measurable revenue paths without degrading calculation completion or Core Web Vitals.

### Required work

- consent-aware analytics adapter and event dictionary;
- affiliate link component, disclosures, click tracking, and rel attributes;
- ad slots behind configuration flags;
- layout-reserved ad containers;
- performance profiling, code splitting, cache policy, image/font optimization;
- project funnel dashboard queries or export baseline;
- feature flags/kill switches for third-party scripts.

### Acceptance gate

- Calculator works with analytics, affiliate, and ads disabled.
- No ad separates input from primary result.
- No third-party script causes material CLS or blocks calculator execution.
- Event payload privacy review passes.
- Performance budgets pass on representative pages or documented blocking evidence is resolved.

## Stage 11 — Full QA, security, accessibility, and release candidate

### Goal

Create a release candidate that can survive real traffic and editorial operation.

### Required work

- full automated test pass;
- independent spot-check of all 20 formulas against documented examples;
- responsive matrix;
- WCAG 2.2 AA audit and fixes;
- security review, rate limiting, CSP, headers, dependency audit;
- backup/restore rehearsal;
- queue/scheduler/health/logging validation;
- cross-browser smoke tests;
- legal pages and commercial disclosures placeholders finalized with confirmed owner information;
- launch rollback plan.

### Acceptance gate

- zero open critical/high formula, security, accessibility, data-loss, or indexing defects.
- medium issues have an explicit owner and launch decision.
- backup restore and rollback are demonstrated.
- release tag/commit is reproducible from documented commands.

## Stage 12 — Production deployment, launch, and evidence loop

### Goal

Deploy safely and establish the data-driven expansion process.

### Required work

- Ubuntu/Nginx/PHP-FPM/MySQL/Redis deployment automation or exact runbook;
- Cloudflare DNS/CDN/WAF configuration checklist;
- TLS, environment secrets, cron, queue workers, backups, monitoring, and alerts;
- production migration and cache warm-up procedure;
- post-deploy smoke tests;
- search-engine verification, sitemap submission, and analytics validation;
- 7-day and 30-day review templates;
- GSC opportunity backlog workflow.

### Acceptance gate

- production health and representative calculator journeys pass;
- HTTPS/canonical/redirect/robots/sitemap behavior is correct;
- error monitoring and backups are active;
- rollback path is available;
- first data-review date and owner are recorded.

### Post-launch expansion rule

A new calculator/page moves from backlog to development only when supported by one or more of:

- meaningful GSC impressions or query variants;
- an existing page ranking near page one for a distinct unmet intent;
- repeated on-site searches or user requests;
- clear project workflow gap;
- monetizable demand with adequate content/formula quality.

Expansion is evaluated in small batches. Each batch must be measured before the next batch.

---

# 17. Mandatory stage handoff format

At the end of every stage, Codex must report:

1. stage goal and status;
2. files created/changed;
3. migrations added and rollback behavior;
4. commands run;
5. test/build results with counts;
6. screenshots or rendered evidence for UI stages;
7. acceptance criteria checklist;
8. known limitations and risks;
9. confirmation that forbidden actions were not taken;
10. exact recommended next stage.

Codex must not claim completion if commands were not run. If the environment prevents a command, state that explicitly and provide the exact unverified item.

---

# 18. Global prohibitions

Codex must never, without explicit approval:

1. replace Laravel/Blade with an SPA;
2. replace the TypeScript calculation source of truth;
3. duplicate formulas in PHP, Blade, Alpine expressions, or content;
4. add `eval`, dynamic function compilation, or database-executable formulas;
5. publish hundreds of backlog pages;
6. fabricate rule sources, code requirements, product coverage, prices, reviews, authors, or credentials;
7. silently change formula defaults or historical project results;
8. remove Imperial or Metric support to save time;
9. require login or payment to reveal the primary calculator answer;
10. place ads between inputs and the primary result;
11. make result/query/share pages indexable by default;
12. expose secrets, raw share tokens in logs, or sensitive project payloads to analytics;
13. commit generated dependencies, environment secrets, database dumps, or production user data;
14. suppress failing tests, weaken assertions, or delete fixtures merely to pass CI;
15. perform destructive database/deployment actions without a verified backup and explicit target;
16. edit unrelated user files or discard pre-existing worktree changes;
17. guess an undecided brand, domain, legal entity, affiliate partner, analytics provider, or ad network.

---

# 19. Definition of launch success

Technical launch is successful when:

- all 20 calculators are correct, usable, documented, and project-enabled;
- the four formula families and reusable engine are proven;
- approximately 30–35 intentional pages are indexable;
- the site is fast, accessible, secure, crawlable, and observable;
- users can turn calculator answers into a consolidated shopping list and cost estimate;
- monetization is present but does not damage task completion;
- the team can add the next evidence-backed calculator mainly through a definition, tested formula composition, editorial content, and fixtures rather than page duplication.

Business validation is not defined by raw page count. The first 12 months should be managed through leading indicators:

- indexed canonical pages;
- impressions and non-brand queries;
- ranking distribution;
- calculator completion rate;
- project-add and shopping-list rate;
- return usage;
- affiliate click-through/revenue per session;
- ad revenue per thousand sessions where enabled;
- Core Web Vitals;
- formula error/validation patterns;
- the number of evidence-backed expansion opportunities.

---

# 20. Product-owner decisions intentionally deferred

These decisions are not blockers for Stages 0–5 and must remain configurable:

- final brand name and domain;
- production logo and visual identity refinements;
- default production currency/region strategy;
- analytics provider;
- ad network;
- affiliate networks/merchants;
- legal entity and final legal copy;
- account launch timing;
- contractor lead-generation partners;
- exact hosting vendor, provided the locked runtime architecture remains supported.

Codex should insert clean configuration seams and explicit TODOs for these items. It must not choose commercial providers or create external accounts without a separate authorization.

---

# 21. Immediate execution instruction

The next implementation action after approval of this document is **Stage 0 only**.

Codex must:

1. inspect the target repository and preserve existing unrelated work;
2. compare the actual environment against Stage 0 requirements;
3. produce a short Stage 0 file/migration/command plan;
4. implement Stage 0;
5. run the full Stage 0 verification suite;
6. stop and deliver the mandatory stage handoff;
7. wait for approval before entering Stage 1.

The existence of this full specification does not authorize Codex to implement Stages 1–12 in one uncontrolled pass.

