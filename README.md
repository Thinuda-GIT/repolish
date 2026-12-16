# repolish

**Find out in one second what your repository is missing before you share it, and fix most of it with one command.**

[![CI](https://github.com/Thinuda-GIT/repolish/actions/workflows/ci.yml/badge.svg)](https://github.com/Thinuda-GIT/repolish/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Thinuda-GIT/repolish)](https://github.com/Thinuda-GIT/repolish/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![repolish score](https://img.shields.io/badge/repolish-100%2F100-brightgreen)](https://github.com/Thinuda-GIT/repolish)

![repolish checking a repository and listing what to fix](docs/demo.png)

## Why

Most open-source projects that never get used are not bad code. They are missing the things that make a stranger trust them: a clear README with a screenshot, a license, a way to contribute, tests and CI, and a release. Nobody tells first-time maintainers this list. `repolish` checks it for you, explains every miss in plain words, and writes the boring files so you can get back to your code.

## Features

- **Score out of 100** across 28 local checks in five areas: docs, community, quality, safety and releases.
- **Tells you how to fix every miss**, not just that something is wrong.
- **`repolish fix`** creates the missing README, LICENSE, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, `.editorconfig`, `.gitignore`, issue and PR templates, and a CI workflow for Node, Python or Go. It **never overwrites** a file you already have.
- **Built-in secret scan** for API keys, tokens and private keys. It reports the file and line, never the secret itself.
- **CI safety checks**: workflow token permissions and actions pinned to commit SHAs.
- **Works offline, needs no token.** The optional `--remote` mode also checks your GitHub description, topics and website.
- **GitHub Action** with a job summary, a `score` output and a `min-score` gate.
- **Zero runtime dependencies**, runs in well under a second.

## Quick start

You need [Node.js](https://nodejs.org) 20 or newer. Run it in any repository folder:

```sh
npx repolish
```

That is the same as `npx repolish check .`. Then let it create what is missing:

```sh
npx repolish fix --dry-run   # see what it would create
npx repolish fix             # create it
```

Or install it globally:

```sh
npm install -g repolish
repolish check path/to/repo
```

## Usage

### `repolish check [path]`

Checks a folder (default: the current folder) and prints the score.

| Option                  | What it does                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `--json`                | Print the full report as JSON                                                        |
| `--markdown`            | Print the report as a Markdown table                                                 |
| `--min-score <n>`       | Exit with code 1 when the score is below `n` (useful in CI)                          |
| `--remote <owner/repo>` | Also check the GitHub description, topics, website, issues and license detection     |
| `--no-color`            | Plain output (colour is also off when `NO_COLOR` is set or output is not a terminal) |

`--remote` works without a token for public repositories. For private ones, or to avoid the API rate limit, set `GITHUB_TOKEN` in your environment. The token is only sent to `api.github.com` and is never printed or stored.

### `repolish fix [path]`

Creates missing files from templates.

| Option            | What it does                                                                                                |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `--dry-run`       | List the files it would create, change nothing                                                              |
| `--author <name>` | Copyright holder for a new LICENSE (default: `author` in `package.json`, else "The _project_ contributors") |

After running it, open the new files and fill in the placeholders, especially the README.

### `repolish badge [path]`

Prints a Markdown badge with the current score, ready to paste into your README.

### GitHub Action

```yaml
name: repolish
on: [push, pull_request]
permissions:
  contents: read
jobs:
  repolish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7 # pin to a commit SHA in real workflows
        with:
          fetch-depth: 0 # so tag checks can see your tags
      - uses: Thinuda-GIT/repolish@v0.1.0
        with:
          min-score: 80
```

| Input       | Default        | What it does                               |
| ----------- | -------------- | ------------------------------------------ |
| `path`      | `.`            | Folder to check                            |
| `min-score` | `0`            | Fail the step below this score             |
| `remote`    |                | `owner/repo` to also check GitHub settings |
| `token`     | workflow token | Used only for `remote`                     |

The step writes the full report to the job summary and sets the `score` output.

### As a library

```js
import { check, formatText } from "repolish";

const report = await check(".");
console.log(report.score);
console.log(formatText(report, "."));
```

## What it checks

| Area                | Checks                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Docs                | README exists, has a title, a description near the top, install and usage sections, a screenshot or GIF, badges, a license section, 300+ words, and no broken relative links |
| Community           | LICENSE (and which one), CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, issue templates, PR template                                                                               |
| Quality             | CI configuration, tests, a linter or formatter, `.editorconfig`, committed lockfile                                                                                          |
| Safety              | `.gitignore` covers `.env`, no credentials in files, workflows set `permissions:`, actions pinned to SHAs                                                                    |
| Release             | CHANGELOG, at least one version tag, manifest version matches the latest tag                                                                                                 |
| Remote (`--remote`) | Description, 3+ topics, website, issues enabled, license detected by GitHub                                                                                                  |

Checks that do not apply to your project (for example a lockfile check when there is no `package.json`, `go.mod` or `Cargo.toml`) are skipped and do not affect the score.

## How it works

`repolish` lists your files with `git ls-files` (so ignored files are left out), or walks the folder if it is not a git repository. Each check is a small function that reads files through a shared cache and returns pass, fail or skip. The score is the weighted share of passing checks. Nothing is uploaded anywhere; the only network call is the optional `--remote` lookup.

## FAQ

**My README has an install section but the check fails.**
The check looks for a heading containing words like "Install", "Getting started", "Quick start" or "Setup". Headings inside code blocks are ignored. If yours uses a different word, open an issue.

**Does `fix` change my existing files?**
No. It only creates files that do not exist yet, and it refuses to write if a file appears between planning and writing.

**Is the secret scan a replacement for gitleaks or GitHub secret scanning?**
No. It catches common, obvious mistakes in the current files. Use [gitleaks](https://github.com/gitleaks/gitleaks) and GitHub push protection for full history scanning.

**Why should actions be pinned to a SHA?**
A tag like `v4` can be moved to different code by whoever controls the action. A full commit SHA cannot.

## Roadmap

See issues labelled [`roadmap`](https://github.com/Thinuda-GIT/repolish/issues?q=label%3Aroadmap). Ideas include GitLab support, a browser version for any public repository URL, and auditing every repository of a user at once.

## Contributing

New checks, better templates and bug reports are very welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add a check in a few minutes.

## License

[MIT](LICENSE). The generated `CODE_OF_CONDUCT.md` is the [Contributor Covenant](https://www.contributor-covenant.org) 2.1 (CC BY 4.0).
