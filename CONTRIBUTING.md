# Contributing to repolish

Thanks for wanting to help! Bug reports, new checks, docs fixes and code are all welcome.

## Set up

You need Node.js 20 or newer.

```sh
git clone https://github.com/Thinuda-GIT/repolish.git
cd repolish
npm ci
npm test
```

Useful scripts:

| Command             | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm test`          | Run the tests once                            |
| `npm run coverage`  | Run tests with a coverage report              |
| `npm run typecheck` | Type-check with TypeScript                    |
| `npm run lint`      | ESLint + Prettier check                       |
| `npm run format`    | Format all files                              |
| `npm run build`     | Build `dist/` (the CLI and the GitHub Action) |
| `npm run check`     | Everything above, then repolish checks itself |

## Adding a check

1. Pick the right file in `src/checks/` (`docs`, `community`, `quality`, `safety`, `release` or `remote`).
2. Add an object with a unique `id`, an `area`, a `weight` (1-8), a plain-language `title` that describes a passing repo, a `fix` that tells people what to do, and a `run` function that returns `pass()`, `fail(detail)` or `skip(reason)`.
3. Return `skip` when the check does not apply (for example, a lockfile check in a repo with no manifest). Skipped checks do not affect the score.
4. Add tests in `tests/` that cover a pass and a fail.
5. If `repolish fix` can create a file for it, add a template in `src/fix/templates.ts`.

Rules for checks:

- Never print secret values. Report file and line only.
- Never use the network unless the user passed `--remote`.
- Keep checks fast: read files through `ctx.read`, which caches.

## Pull requests

1. Create a branch: `git checkout -b feat/my-check`.
2. Make your change with tests.
3. Run `npm run check` and `npm run build` (the GitHub Action runs from the committed `dist/`, so commit the rebuilt files).
4. Add a line to `CHANGELOG.md` under "Unreleased".
5. Open a pull request and fill in the template.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
