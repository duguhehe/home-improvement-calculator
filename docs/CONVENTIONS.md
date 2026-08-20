# Repository conventions

## Stage control

Implement only the stage explicitly authorized by the product owner. Each stage must meet its acceptance gate and receive approval before work begins on the next stage.

## Application boundaries

- Keep public content and routing server-rendered with Laravel and Blade.
- Keep browser interaction small and progressively enhanced with Alpine.js.
- Keep calculation logic in the strict TypeScript Calculator Core once Stage 1 begins.
- Treat MySQL records as content, rules, materials, and version metadata—not executable formulas.
- Use SI base units internally for every future physical calculation.

## Code and files

- Use English for code, identifiers, tests, documentation, metadata, and public UI.
- Prefer focused changes and preserve unrelated work.
- Use Laravel Pint for PHP and Blade formatting.
- Use Prettier and ESLint for TypeScript, JavaScript, CSS, JSON, YAML, and Markdown.
- Place PHP feature tests in `tests/Feature`, PHP unit tests in `tests/Unit`, and TypeScript tests in `tests-ts`.
- Never commit `.env`, secrets, tokens, `vendor`, `node_modules`, generated builds, database dumps, or user data.

## Configuration

- Read the public name from `APP_NAME` and origin from `APP_URL`.
- Keep MySQL and Redis connection details environment-specific.
- Keep third-party analytics, advertising, affiliate, mail, and commercial integrations disabled until their authorized stages.

## Pull requests

Every change should state its active stage, list verification commands actually run, and call out migrations, configuration changes, and unverified behavior. Failing tests or fixtures must be diagnosed, not weakened or removed to obtain a green build.
