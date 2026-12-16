# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-17

### Added

- `repolish check`: 28 checks across docs, community files, quality, safety and releases, with a score out of 100.
- Optional `--remote owner/repo` mode that also checks the GitHub description, topics, website, issues and license detection.
- `repolish fix`: creates missing README, LICENSE, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, CHANGELOG, .editorconfig, .gitignore, issue and PR templates, and a CI workflow for Node, Python or Go. Never overwrites existing files.
- `repolish badge`: prints a score badge for your README.
- Built-in secret scan that reports file and line only, never the secret.
- GitHub Action with job summary, `score` output and `min-score` threshold.
- Text, JSON and Markdown output.

[Unreleased]: https://github.com/Thinuda-GIT/repolish/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Thinuda-GIT/repolish/releases/tag/v0.1.0
