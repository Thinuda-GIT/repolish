import { CODE_OF_CONDUCT } from "./coc.js";

/** Values used to fill in templates. */
export interface TemplateVars {
  /** Project name, usually the folder or package name. */
  name: string;
  /** Copyright holder for the LICENSE. */
  author: string;
  year: number;
  stack: Stack;
}

export type Stack = "node" | "python" | "go" | "generic";

/** Pinned action versions used in generated workflows. */
const CHECKOUT = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1";
const SETUP_NODE = "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0";
const SETUP_PYTHON = "actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0";
const SETUP_GO = "actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0";

const README = (v: TemplateVars) => `# ${v.name}

One or two sentences: what ${v.name} does and who it is for.

<!-- Replace with a screenshot or a short GIF of the project in action. -->
![Demo](docs/demo.png)

## Why

Describe the problem this project solves in 2-4 sentences.

## Features

- Feature one
- Feature two
- Feature three

## Installation

\`\`\`sh
# how to install
\`\`\`

## Usage

\`\`\`sh
# the most common example
\`\`\`

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
`;

const LICENSE_MIT = (v: TemplateVars) => `MIT License

Copyright (c) ${v.year} ${v.author}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

const SETUP_STEPS: Record<Stack, string> = {
  node: "npm ci\nnpm test",
  python: 'python -m venv .venv\n. .venv/bin/activate\npip install -e ".[dev]"\npytest',
  go: "go test ./...",
  generic: "# describe how to build and test the project",
};

const CONTRIBUTING = (v: TemplateVars) => `# Contributing to ${v.name}

Thanks for wanting to help! Bug reports, ideas, docs fixes and code are all welcome.

## Reporting bugs and asking for features

Open an issue using one of the templates. Please search existing issues first.

## Making a change

1. Fork the repository and create a branch: \`git checkout -b fix/short-description\`.
2. Set up the project and run the tests:

   \`\`\`sh
${SETUP_STEPS[v.stack]
  .split("\n")
  .map((l) => `   ${l}`)
  .join("\n")}
   \`\`\`

3. Make your change, with tests where it makes sense.
4. Add a line to \`CHANGELOG.md\` under "Unreleased".
5. Open a pull request and fill in the template.

Small pull requests are reviewed faster than big ones.

## Code of conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
`;

const SECURITY = (v: TemplateVars) => `# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems in ${v.name}.

Report it privately instead: open the **Security** tab of this repository and click
**Report a vulnerability**. Include steps to reproduce and the impact you expect.

You should get a first reply within 7 days.
`;

const CHANGELOG = () => `# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- First version.
`;

const EDITORCONFIG = () => `root = true

[*]
charset = utf-8
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
indent_style = space
indent_size = 2

[*.{py,go}]
indent_size = 4

[{*.go,Makefile}]
indent_style = tab

[*.md]
trim_trailing_whitespace = false
`;

const GITIGNORE = () => `# Dependencies and build output
node_modules/
dist/
build/
__pycache__/
.venv/
coverage/

# Secrets and local environment
.env
.env.*
!.env.example
*.pem

# Editor and OS files
.vscode/
.idea/
.DS_Store
Thumbs.db
`;

const BUG_REPORT = () => `name: Bug report
description: Something does not work as expected
labels: [bug]
body:
  - type: textarea
    id: what-happened
    attributes:
      label: What happened?
      description: What did you do, what did you expect, and what happened instead?
    validations:
      required: true
  - type: textarea
    id: steps
    attributes:
      label: Steps to reproduce
    validations:
      required: true
  - type: input
    id: version
    attributes:
      label: Version
  - type: input
    id: os
    attributes:
      label: Operating system
`;

const FEATURE_REQUEST = () => `name: Feature request
description: Suggest an idea or improvement
labels: [enhancement]
body:
  - type: textarea
    id: problem
    attributes:
      label: What problem would this solve?
    validations:
      required: true
  - type: textarea
    id: solution
    attributes:
      label: What would you like to happen?
    validations:
      required: true
`;

const PR_TEMPLATE = () => `## What does this change?

<!-- Describe the change and link the issue it fixes, e.g. "Fixes #12". -->

## Checklist

- [ ] Tests added or updated
- [ ] Docs updated if behaviour changed
- [ ] CHANGELOG.md updated
`;

const CI_STEPS: Record<Stack, string> = {
  node: `      - uses: ${SETUP_NODE}
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test --if-present
      - run: npm run lint --if-present`,
  python: `      - uses: ${SETUP_PYTHON}
        with:
          python-version: "3.12"
      - run: python -m pip install --upgrade pip
      - run: pip install -e ".[dev]" || pip install -r requirements.txt
      - run: python -m pytest`,
  go: `      - uses: ${SETUP_GO}
        with:
          go-version-file: go.mod
      - run: go vet ./...
      - run: go test ./...`,
  generic: `      - run: echo "Add your build and test commands here"`,
};

const CI = (v: TemplateVars) => `name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
${CI_STEPS[v.stack]}
`;

/** A file that `repolish fix` can create. */
export interface Template {
  path: string;
  /** Ids of the checks this file fixes. */
  fixes: string[];
  render(vars: TemplateVars): string;
}

export const TEMPLATES: Template[] = [
  { path: "README.md", fixes: ["readme"], render: README },
  { path: "LICENSE", fixes: ["license"], render: LICENSE_MIT },
  { path: "CONTRIBUTING.md", fixes: ["contributing"], render: CONTRIBUTING },
  {
    path: "CODE_OF_CONDUCT.md",
    fixes: ["code-of-conduct"],
    render: () =>
      CODE_OF_CONDUCT.replace(
        "__CONTACT__",
        "the project maintainers using the contact details on their GitHub profile",
      ),
  },
  { path: "SECURITY.md", fixes: ["security-policy"], render: SECURITY },
  { path: "CHANGELOG.md", fixes: ["changelog"], render: CHANGELOG },
  { path: ".editorconfig", fixes: ["editorconfig"], render: EDITORCONFIG },
  { path: ".gitignore", fixes: ["gitignore"], render: GITIGNORE },
  { path: ".github/ISSUE_TEMPLATE/bug_report.yml", fixes: ["issue-templates"], render: BUG_REPORT },
  {
    path: ".github/ISSUE_TEMPLATE/feature_request.yml",
    fixes: ["issue-templates"],
    render: FEATURE_REQUEST,
  },
  { path: ".github/PULL_REQUEST_TEMPLATE.md", fixes: ["pr-template"], render: PR_TEMPLATE },
  { path: ".github/workflows/ci.yml", fixes: ["ci"], render: CI },
];
