import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** Create a temporary folder containing the given files. */
export function makeRepo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "repolish-test-"));
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
  return root;
}

/** Turn a folder into a git repository with one commit and optional tags. */
export function gitInit(root: string, tags: string[] = []): void {
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=test",
        "-c",
        "user.email=test@example.com",
        "-c",
        "commit.gpgsign=false",
        "-c",
        "tag.gpgsign=false",
        ...args,
      ],
      { cwd: root, stdio: "ignore" },
    );
  git("init", "-q", "-b", "main");
  git("add", "-A");
  git("commit", "-q", "-m", "init", "--allow-empty");
  for (const t of tags) git("tag", t);
}

const PIN = "0123456789abcdef0123456789abcdef01234567";

const LONG_TEXT = Array.from(
  { length: 40 },
  (_, i) => `Sentence number ${i} explains one more useful detail about the project.`,
).join(" ");

/** A repository that should pass every local check. */
export const PERFECT: Record<string, string> = {
  "README.md": `# demo

[![CI](https://img.shields.io/badge/ci-passing-green)](https://example.com)

Demo is a small tool that helps people check things quickly and easily.

![Screenshot](docs/screenshot.png)

## Installation

\`\`\`sh
npm install demo
\`\`\`

## Usage

See [the guide](docs/guide.md#start) and [contributing](CONTRIBUTING.md).

${LONG_TEXT}

## License

MIT
`,
  "docs/screenshot.png": "png",
  "docs/guide.md": "# Guide\n",
  LICENSE: "MIT License\n\nPermission is hereby granted, free of charge, to any person...",
  "CONTRIBUTING.md": "# Contributing\n",
  "CODE_OF_CONDUCT.md": "# Code of conduct\n",
  "SECURITY.md": "# Security\n",
  "CHANGELOG.md": "# Changelog\n",
  ".github/ISSUE_TEMPLATE/bug_report.yml": "name: Bug\n",
  ".github/PULL_REQUEST_TEMPLATE.md": "## What\n",
  ".github/workflows/ci.yml": `name: CI
on: [push]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${PIN} # v7
      - uses: ./local-action
      - run: npm test
`,
  "tests/demo.test.ts": "test",
  "eslint.config.js": "export default [];\n",
  ".editorconfig": "root = true\n",
  ".gitignore": "node_modules/\n.env\n.env.*\n",
  "package.json": JSON.stringify({ name: "demo", version: "1.0.0", author: "Demo Author <a@b.c>" }),
  "package-lock.json": "{}",
};
