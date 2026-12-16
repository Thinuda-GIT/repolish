// src/checks/util.ts
var pass = (detail) => ({ status: "pass", detail });
var fail = (detail) => ({ status: "fail", detail });
var skip = (detail) => ({ status: "skip", detail });
function findCommunityFile(ctx, baseName) {
  const pattern = new RegExp(`^(\\.github/|docs/)?${baseName}(\\.(md|markdown|rst|txt))?$`, "i");
  const matches = ctx.findAll(pattern).sort((a, b) => a.split("/").length - b.split("/").length);
  return matches[0];
}
function findReadme(ctx) {
  return findCommunityFile(ctx, "readme");
}
function stripCode(markdown) {
  return markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}
function headings(markdown) {
  const text = stripCode(markdown);
  const out = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const atx = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (atx?.[1]) out.push(atx[1]);
    const next = lines[i + 1];
    if (next !== void 0 && /^\s{0,3}(=+|-+)\s*$/.test(next) && line.trim() && !/^\s*[-*]/.test(line)) {
      out.push(line.trim());
    }
  });
  for (const m of text.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)) {
    if (m[1]) out.push(m[1].replace(/<[^>]+>/g, "").trim());
  }
  return out;
}
function hasHeading(markdown, pattern) {
  return headings(markdown).some((h) => pattern.test(h));
}
function imageUrls(markdown) {
  const text = stripCode(markdown);
  const urls = [];
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
    if (m[1]) urls.push(m[1]);
  }
  for (const m of text.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    if (m[1]) urls.push(m[1]);
  }
  const refs = /* @__PURE__ */ new Map();
  for (const m of text.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*<?(\S+?)>?(?:\s+.*)?$/gm)) {
    if (m[1] && m[2]) refs.set(m[1].toLowerCase(), m[2]);
  }
  for (const m of text.matchAll(/!\[([^\]]*)\]\[([^\]]*)\]/g)) {
    const key = (m[2] || m[1] || "").toLowerCase();
    const url = refs.get(key);
    if (url) urls.push(url);
  }
  return urls;
}
function isBadgeUrl(url) {
  return /shields\.io|badgen\.net|badge\.fury\.io|\/badges?\/|badge\.svg|\/badge(\?|$)|codecov\.io|coveralls\.io|travis-ci|circleci\.com.*svg|img\.shields/i.test(
    url
  );
}
function wordCount(markdown) {
  const text = stripCode(markdown).replace(/<[^>]+>/g, " ").replace(/\]\([^)]*\)/g, "]").replace(/[#>*_`[\]|-]/g, " ");
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

// src/checks/community.ts
function detectLicense(text) {
  const t = text.replace(/\s+/g, " ");
  if (/Permission is hereby granted, free of charge/i.test(t)) return "MIT";
  if (/Apache License/i.test(t) && /Version 2\.0/i.test(t)) return "Apache-2.0";
  if (/GNU AFFERO GENERAL PUBLIC LICENSE/i.test(t)) return "AGPL-3.0";
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(t)) return "LGPL";
  if (/GNU GENERAL PUBLIC LICENSE/i.test(t)) {
    return /Version 3/i.test(t) ? "GPL-3.0" : /Version 2/i.test(t) ? "GPL-2.0" : "GPL";
  }
  if (/Mozilla Public License,? (Version )?2\.0/i.test(t)) return "MPL-2.0";
  if (/This is free and unencumbered software released into the public domain/i.test(t)) {
    return "Unlicense";
  }
  if (/Permission to use, copy, modify, and\/or distribute this software/i.test(t)) return "ISC";
  if (/Redistribution and use in source and binary forms/i.test(t)) {
    return /Neither the name/i.test(t) ? "BSD-3-Clause" : "BSD-2-Clause";
  }
  if (/Boost Software License/i.test(t)) return "BSL-1.0";
  if (/CC0 1\.0 Universal/i.test(t)) return "CC0-1.0";
  return void 0;
}
var communityChecks = [
  {
    id: "license",
    area: "Community",
    weight: 8,
    title: "Has a LICENSE file",
    fix: "Without a license nobody may legally use your code. Add LICENSE (MIT is a common choice): `repolish fix`.",
    run: ({ ctx }) => {
      const path = ctx.find(/^(licen[cs]e|copying)(\.[a-z]+)?$/i);
      if (!path) return fail();
      const spdx = detectLicense(ctx.read(path) ?? "");
      return pass(spdx ? `${path} (${spdx})` : `${path} (license type not recognised)`);
    }
  },
  {
    id: "contributing",
    area: "Community",
    weight: 4,
    title: "Has contributing guidelines",
    fix: "Add CONTRIBUTING.md explaining how to set up the project, run tests and open a pull request.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "contributing");
      return p ? pass(p) : fail();
    }
  },
  {
    id: "code-of-conduct",
    area: "Community",
    weight: 3,
    title: "Has a code of conduct",
    fix: "Add CODE_OF_CONDUCT.md. The Contributor Covenant is the most common: `repolish fix`.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "code[_-]of[_-]conduct");
      return p ? pass(p) : fail();
    }
  },
  {
    id: "security-policy",
    area: "Community",
    weight: 3,
    title: "Has a security policy",
    fix: "Add SECURITY.md telling people how to report vulnerabilities privately.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "security");
      return p ? pass(p) : fail();
    }
  },
  {
    id: "issue-templates",
    area: "Community",
    weight: 3,
    title: "Has issue templates",
    fix: "Add bug report and feature request forms in .github/ISSUE_TEMPLATE/.",
    run: ({ ctx }) => {
      const p = ctx.find(/^\.github\/(ISSUE_TEMPLATE\/.+|ISSUE_TEMPLATE\.md)$/i);
      return p ? pass() : fail();
    }
  },
  {
    id: "pr-template",
    area: "Community",
    weight: 2,
    title: "Has a pull request template",
    fix: "Add .github/PULL_REQUEST_TEMPLATE.md with a short checklist for contributors.",
    run: ({ ctx }) => {
      const p = ctx.find(
        /^(\.github\/|docs\/)?(pull_request_template(\.md)?|PULL_REQUEST_TEMPLATE\/.+)$/i
      );
      return p ? pass(p) : fail();
    }
  }
];

// src/checks/docs.ts
import { posix } from "path";
var MIN_WORDS = 300;
function withReadme(fn) {
  return (input) => {
    const path = findReadme(input.ctx);
    const text = path ? input.ctx.read(path) : void 0;
    if (!path || text === void 0) return fail("no README");
    return fn(text, path, input);
  };
}
function relativeLinks(markdown) {
  const text = stripCode(markdown).replace(/`[^`\n]*`/g, "");
  const targets = [];
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
    if (m[1]) targets.push(m[1]);
  }
  for (const m of text.matchAll(/<(?:a|img)\b[^>]*\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    if (m[1]) targets.push(m[1]);
  }
  for (const m of text.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+.*)?$/gm)) {
    if (m[1]) targets.push(m[1]);
  }
  return targets.filter((t) => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(t));
}
var docsChecks = [
  {
    id: "readme",
    area: "Docs",
    weight: 8,
    title: "Has a README",
    fix: "Create README.md in the repository root. `repolish fix` writes a starter one.",
    run: ({ ctx }) => {
      const path = findReadme(ctx);
      return path ? pass(path) : fail();
    }
  },
  {
    id: "readme-title",
    area: "Docs",
    weight: 2,
    title: "README starts with a title",
    fix: "Add a top-level heading with the project name, e.g. `# my-project`.",
    run: withReadme((text) => {
      const head = stripCode(text).split(/\r?\n/).slice(0, 40).join("\n");
      return /^\s{0,3}#\s+\S/m.test(head) || /<h1\b/i.test(head) || /^.+\n=+\s*$/m.test(head) ? pass() : fail("no level-1 heading near the top");
    })
  },
  {
    id: "readme-description",
    area: "Docs",
    weight: 2,
    title: "README explains what the project does near the top",
    fix: "Under the title, add one or two sentences that say what the project does and who it is for.",
    run: withReadme((text) => {
      const lines = stripCode(text).split(/\r?\n/).slice(0, 40);
      const prose = lines.some((line) => {
        const plain = line.replace(/<[^>]+>/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/^\s*(#+|>|[-*+]|\d+\.)\s*/, "").trim();
        return plain.split(/\s+/).filter((w) => new RegExp("\\p{L}", "u").test(w)).length >= 6;
      });
      return prose ? pass() : fail("no sentence found in the first 40 lines");
    })
  },
  {
    id: "readme-install",
    area: "Docs",
    weight: 5,
    title: "README has an installation section",
    fix: 'Add a "## Installation" or "## Quick start" section with copy-paste commands.',
    run: withReadme(
      (text) => hasHeading(text, /install|getting started|quick ?start|set ?up|download|requirements/i) ? pass() : fail()
    )
  },
  {
    id: "readme-usage",
    area: "Docs",
    weight: 5,
    title: "README has a usage section",
    fix: 'Add a "## Usage" section with at least one real example.',
    run: withReadme(
      (text) => hasHeading(text, /usage|example|how to use|tutorial|commands|api|demo|guide/i) ? pass() : fail()
    )
  },
  {
    id: "readme-visual",
    area: "Docs",
    weight: 4,
    title: "README shows a screenshot, GIF or diagram",
    fix: "Add a screenshot or a short demo GIF of the project in action near the top of the README.",
    run: withReadme((text) => {
      const visuals = imageUrls(text).filter((u) => !isBadgeUrl(u));
      return visuals.length > 0 ? pass(visuals[0]) : fail();
    })
  },
  {
    id: "readme-badges",
    area: "Docs",
    weight: 2,
    title: "README has status badges",
    fix: "Add badges for CI status, latest release and license (see https://shields.io).",
    run: withReadme((text) => {
      const badges = imageUrls(text).filter(isBadgeUrl);
      return badges.length > 0 ? pass(`${badges.length} badge(s)`) : fail();
    })
  },
  {
    id: "readme-license",
    area: "Docs",
    weight: 2,
    title: "README mentions the license",
    fix: 'Add a short "## License" section at the end of the README.',
    run: withReadme((text) => hasHeading(text, /licen[cs]e/i) ? pass() : fail())
  },
  {
    id: "readme-length",
    area: "Docs",
    weight: 3,
    title: `README has enough detail (${MIN_WORDS}+ words)`,
    fix: "Explain why the project exists, its features, and how to use it. Short READMEs lose visitors.",
    run: withReadme((text) => {
      const n = wordCount(text);
      return n >= MIN_WORDS ? pass(`${n} words`) : fail(`${n} words`);
    })
  },
  {
    id: "readme-links",
    area: "Docs",
    weight: 3,
    title: "README has no broken relative links",
    fix: "Fix or remove links that point to files that do not exist in the repository.",
    run: withReadme((text, path, { ctx }) => {
      const base = posix.dirname(path);
      const broken = [];
      for (const raw of relativeLinks(text)) {
        let target = raw.split("#")[0]?.split("?")[0] ?? "";
        if (!target) continue;
        try {
          target = decodeURIComponent(target);
        } catch {
        }
        const resolved = target.startsWith("/") ? posix.normalize(target.slice(1)) : posix.normalize(posix.join(base, target));
        const clean = resolved.replace(/\/$/, "");
        const exists = clean === "." || ctx.has(clean) || ctx.files.some((f) => f.startsWith(`${clean}/`));
        if (!exists) broken.push(raw);
      }
      if (broken.length === 0) return pass();
      return fail(`broken: ${broken.slice(0, 3).join(", ")}${broken.length > 3 ? ", ..." : ""}`);
    })
  }
];

// src/checks/quality.ts
var CI_FILES = /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|\.circleci\/config\.yml|azure-pipelines\.yml|\.travis\.yml|Jenkinsfile|bitbucket-pipelines\.yml|\.woodpecker\.ya?ml|\.drone\.yml)$/i;
var TEST_PATHS = /(^|\/)(tests?|__tests__|specs?|testing)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$|_spec\.rb$|Tests?\.(cs|java|kt|swift)$/i;
var LINT_FILES = /(^|\/)(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[a-z]+)?|biome\.jsonc?|\.prettierrc(\.[a-z]+)?|prettier\.config\.[cm]?js|\.?ruff\.toml|\.flake8|\.pylintrc|\.golangci\.ya?ml|\.rubocop\.yml|\.stylelintrc(\.[a-z]+)?|deno\.jsonc?|rustfmt\.toml|clippy\.toml|\.swiftlint\.yml|\.pre-commit-config\.yaml)$/i;
var LINT_COMMANDS = /\b(eslint|ruff|flake8|pylint|golangci-lint|staticcheck|go vet|gofmt|clippy|rubocop|biome|prettier|black|mypy|npm run lint|pnpm lint|yarn lint)\b/i;
function ciFiles(ctx) {
  return ctx.findAll(CI_FILES);
}
function expectedLockfiles(ctx) {
  const out = [];
  if (ctx.has("package.json")) {
    out.push({
      manifest: "package.json",
      locks: [
        "package-lock.json",
        "npm-shrinkwrap.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "bun.lockb",
        "bun.lock"
      ]
    });
  }
  if (ctx.has("go.mod") && /^\s*require\b/m.test(ctx.read("go.mod") ?? "")) {
    out.push({ manifest: "go.mod", locks: ["go.sum"] });
  }
  if (ctx.has("Cargo.toml") && (ctx.has("src/main.rs") || /\[\[bin\]\]/.test(ctx.read("Cargo.toml") ?? ""))) {
    out.push({ manifest: "Cargo.toml", locks: ["Cargo.lock"] });
  }
  if (ctx.has("Gemfile")) out.push({ manifest: "Gemfile", locks: ["Gemfile.lock"] });
  return out;
}
var qualityChecks = [
  {
    id: "ci",
    area: "Quality",
    weight: 8,
    title: "Has continuous integration",
    fix: "Add a workflow in .github/workflows/ that runs your tests on every push and pull request. `repolish fix` writes one for Node, Python and Go.",
    run: ({ ctx }) => {
      const files = ciFiles(ctx);
      return files.length > 0 ? pass(files.join(", ")) : fail();
    }
  },
  {
    id: "tests",
    area: "Quality",
    weight: 6,
    title: "Has automated tests",
    fix: "Add tests (for example a tests/ folder) so contributors can change code with confidence.",
    run: ({ ctx }) => {
      const tests = ctx.findAll(TEST_PATHS);
      return tests.length > 0 ? pass(`${tests.length} test file(s)`) : fail();
    }
  },
  {
    id: "lint",
    area: "Quality",
    weight: 3,
    title: "Has a linter or formatter set up",
    fix: "Configure a linter/formatter (ESLint + Prettier, Ruff, gofmt + go vet ...) and run it in CI.",
    run: ({ ctx }) => {
      const file = ctx.find(LINT_FILES);
      if (file) return pass(file);
      const pyproject = ctx.read("pyproject.toml") ?? "";
      if (/^\[tool\.(ruff|black|pylint|flake8|mypy)/m.test(pyproject))
        return pass("pyproject.toml");
      const pkg = ctx.read("package.json") ?? "";
      if (/"eslintConfig"|"prettier"\s*:|"lint"\s*:/.test(pkg)) return pass("package.json");
      const inCi = ciFiles(ctx).find((f) => LINT_COMMANDS.test(ctx.read(f) ?? ""));
      return inCi ? pass(`runs in ${inCi}`) : fail();
    }
  },
  {
    id: "editorconfig",
    area: "Quality",
    weight: 1,
    title: "Has an .editorconfig",
    fix: "Add .editorconfig so every editor uses the same indentation and line endings.",
    run: ({ ctx }) => ctx.has(".editorconfig") ? pass() : fail()
  },
  {
    id: "lockfile",
    area: "Quality",
    weight: 2,
    title: "Dependency lockfile is committed",
    fix: "Commit your lockfile (package-lock.json, go.sum, Cargo.lock ...) so installs are reproducible.",
    run: ({ ctx }) => {
      const expected = expectedLockfiles(ctx);
      if (expected.length === 0) return skip("no manifest that needs a lockfile");
      const missing = expected.filter((e) => !e.locks.some((l) => ctx.has(l)));
      if (missing.length === 0) return pass();
      return fail(`missing for ${missing.map((m) => m.manifest).join(", ")}`);
    }
  }
];

// src/checks/release.ts
function manifestVersion(ctx) {
  const pkg = ctx.read("package.json");
  if (pkg) {
    try {
      const v = JSON.parse(pkg).version;
      if (typeof v === "string" && v) return { file: "package.json", version: v };
    } catch {
    }
  }
  const pyproject = ctx.read("pyproject.toml");
  if (pyproject) {
    const section = /^\[project\]([\s\S]*?)(^\[|$(?![\s\S]))/m.exec(pyproject)?.[1] ?? "";
    const v = /^\s*version\s*=\s*["']([^"']+)["']/m.exec(section)?.[1];
    if (v) return { file: "pyproject.toml", version: v };
  }
  const cargo = ctx.read("Cargo.toml");
  if (cargo) {
    const section = /^\[package\]([\s\S]*?)(^\[|$(?![\s\S]))/m.exec(cargo)?.[1] ?? "";
    const v = /^\s*version\s*=\s*["']([^"']+)["']/m.exec(section)?.[1];
    if (v) return { file: "Cargo.toml", version: v };
  }
  return void 0;
}
function tagVersion(tag) {
  const afterAt = tag.includes("@") ? tag.slice(tag.lastIndexOf("@") + 1) : tag;
  return afterAt.replace(/^v/i, "");
}
var releaseChecks = [
  {
    id: "changelog",
    area: "Release",
    weight: 4,
    title: "Has a changelog",
    fix: "Add CHANGELOG.md (see https://keepachangelog.com) so users can see what changed between versions.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "changelog") ?? findCommunityFile(ctx, "changes") ?? findCommunityFile(ctx, "history") ?? findCommunityFile(ctx, "news");
      return p ? pass(p) : fail();
    }
  },
  {
    id: "tags",
    area: "Release",
    weight: 3,
    title: "Has at least one version tag",
    fix: "Tag a release, e.g. `git tag v0.1.0 && git push --tags`, and publish it on GitHub Releases.",
    run: ({ ctx }) => {
      if (!ctx.isGit) return skip("not a git repository");
      return ctx.tags.length > 0 ? pass(`latest ${ctx.tags[0]}`) : fail();
    }
  },
  {
    id: "version-match",
    area: "Release",
    weight: 3,
    title: "Manifest version matches the latest tag",
    fix: "Bump the version in your manifest when you tag a release (or tag the version you declared).",
    run: ({ ctx }) => {
      const declared = manifestVersion(ctx);
      if (!declared) return skip("no version in a manifest");
      const latest = ctx.tags[0];
      if (!latest) return skip("no tags yet");
      const tagged = tagVersion(latest);
      return tagged === declared.version ? pass(`${declared.file} ${declared.version}`) : fail(`${declared.file} says ${declared.version}, latest tag is ${latest}`);
    }
  }
];

// src/checks/remote.ts
function withRemote(fn) {
  return ({ remote }) => remote ? fn(remote) : skip("run with --remote owner/repo");
}
var remoteChecks = [
  {
    id: "remote-description",
    area: "Remote",
    weight: 2,
    title: "GitHub description is set",
    fix: "On GitHub, click the gear next to About and add a one-sentence description.",
    run: withRemote((r) => r.description?.trim() ? pass() : fail())
  },
  {
    id: "remote-topics",
    area: "Remote",
    weight: 2,
    title: "GitHub topics are set (3 or more)",
    fix: "Add 5-10 topics in the About box so people can find the repository in search.",
    run: withRemote((r) => {
      const n = r.topics?.length ?? 0;
      return n >= 3 ? pass(`${n} topics`) : fail(`${n} topics`);
    })
  },
  {
    id: "remote-homepage",
    area: "Remote",
    weight: 1,
    title: "GitHub website link is set",
    fix: "Add a website (docs, demo or package page) in the About box.",
    run: withRemote((r) => r.homepage?.trim() ? pass() : fail())
  },
  {
    id: "remote-issues",
    area: "Remote",
    weight: 1,
    title: "Issues are enabled",
    fix: "Enable Issues in Settings > General > Features so users can report bugs.",
    run: withRemote((r) => r.has_issues ? pass() : fail())
  },
  {
    id: "remote-license",
    area: "Remote",
    weight: 1,
    title: "GitHub detects the license",
    fix: "Use a standard license text so GitHub can detect it and show it in the sidebar.",
    run: withRemote(
      (r) => r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? pass(r.license.spdx_id) : fail()
    )
  }
];
async function fetchRemote(slug, token, fetchImpl = fetch) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(slug)) {
    throw new Error(`"${slug}" is not a repository. Use the form owner/repo.`);
  }
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "repolish",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(`https://api.github.com/repos/${slug}`, { headers });
  if (res.status === 404) {
    throw new Error(
      `Repository ${slug} was not found. If it is private, set the GITHUB_TOKEN environment variable.`
    );
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error(
      "GitHub API rate limit reached. Wait an hour or set the GITHUB_TOKEN environment variable."
    );
  }
  if (!res.ok) throw new Error(`GitHub API answered ${res.status} for ${slug}.`);
  return await res.json();
}

// src/checks/safety.ts
var SECRET_RULES = [
  { name: "AWS access key", pattern: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub token", pattern: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/ },
  { name: "GitHub fine-grained token", pattern: /\bgithub_pat_[A-Za-z0-9_]{50,}\b/ },
  { name: "Anthropic API key", pattern: /\bsk-ant-[A-Za-z0-9_-]{30,}/ },
  { name: "OpenAI API key", pattern: /\bsk-(proj-)?[A-Za-z0-9_-]{40,}/ },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Slack token", pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Stripe live key", pattern: /\b(sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { name: "npm token", pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { name: "PyPI token", pattern: /\bpypi-AgEIcHlwaS5vcmc[A-Za-z0-9_-]{50,}/ },
  {
    name: "private key",
    pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY( BLOCK)?-----/
  }
];
var ENV_EXAMPLE = /\.(example|sample|template|dist|defaults?)$/i;
function scanSecrets(ctx, limit = 50) {
  const hits = [];
  for (const file of ctx.files) {
    if (hits.length >= limit) break;
    const base = file.split("/").pop() ?? file;
    if (/^\.env(\..+)?$/i.test(base) && !ENV_EXAMPLE.test(base)) {
      hits.push({ file, line: 0, rule: "committed .env file" });
      continue;
    }
    const text = ctx.read(file);
    if (text === void 0) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length && hits.length < limit; i++) {
      const line = lines[i] ?? "";
      if (line.length > 5e3) continue;
      for (const rule of SECRET_RULES) {
        if (rule.pattern.test(line)) {
          hits.push({ file, line: i + 1, rule: rule.name });
          break;
        }
      }
    }
  }
  return hits;
}
function workflows(ctx) {
  return ctx.findAll(/^\.github\/workflows\/[^/]+\.ya?ml$/i);
}
function unpinnedActions(yaml) {
  const out = [];
  for (const m of yaml.matchAll(/^\s*(?:-\s*)?uses:\s*["']?([^"'\s#]+)/gm)) {
    const ref = m[1] ?? "";
    if (ref.startsWith("./") || ref.startsWith("docker://")) continue;
    const at = ref.lastIndexOf("@");
    const version = at >= 0 ? ref.slice(at + 1) : "";
    if (!/^[0-9a-f]{40}$/.test(version)) out.push(ref);
  }
  return out;
}
var safetyChecks = [
  {
    id: "gitignore",
    area: "Safety",
    weight: 3,
    title: ".gitignore keeps .env files out of git",
    fix: "Add a .gitignore with `.env` and `.env.*` (plus `!.env.example`) so secrets are never committed.",
    run: ({ ctx }) => {
      const text = ctx.read(".gitignore");
      if (text === void 0) return fail("no .gitignore");
      const coversEnv = text.split(/\r?\n/).some((l) => /^\s*(\*\*\/)?\/?(\.env\*?|\.env\.\*|\*\.env|\.env\/?)\s*$/.test(l));
      return coversEnv ? pass() : fail(".gitignore does not list .env");
    }
  },
  {
    id: "no-secrets",
    area: "Safety",
    weight: 6,
    title: "No credentials found in files",
    fix: "Remove the credential, rotate it (assume it is leaked), and rewrite git history if it was ever pushed.",
    run: ({ ctx }) => {
      const hits = scanSecrets(ctx);
      if (hits.length === 0) return pass();
      const where = hits.slice(0, 5).map((h) => h.line ? `${h.file}:${h.line} (${h.rule})` : `${h.file} (${h.rule})`).join(", ");
      return fail(`${hits.length} possible secret(s): ${where}${hits.length > 5 ? ", ..." : ""}`);
    }
  },
  {
    id: "workflow-permissions",
    area: "Safety",
    weight: 3,
    title: "GitHub workflows limit their token permissions",
    fix: "Add `permissions: contents: read` at the top of each workflow and raise it only in jobs that need more.",
    run: ({ ctx }) => {
      const files = workflows(ctx);
      if (files.length === 0) return skip("no GitHub workflows");
      const missing = files.filter((f) => !/^permissions\s*:/m.test(ctx.read(f) ?? ""));
      return missing.length === 0 ? pass() : fail(`missing in ${missing.join(", ")}`);
    }
  },
  {
    id: "actions-pinned",
    area: "Safety",
    weight: 3,
    title: "Third-party actions are pinned to a commit SHA",
    fix: "Replace `uses: owner/action@v1` with `uses: owner/action@<full commit sha> # v1` so a moved tag cannot change your CI.",
    run: ({ ctx }) => {
      const files = workflows(ctx);
      if (files.length === 0) return skip("no GitHub workflows");
      const unpinned = files.flatMap((f) => unpinnedActions(ctx.read(f) ?? ""));
      if (unpinned.length === 0) return pass();
      const unique = [...new Set(unpinned)];
      return fail(`${unique.slice(0, 3).join(", ")}${unique.length > 3 ? ", ..." : ""}`);
    }
  }
];

// src/checks/index.ts
var allChecks = [
  ...docsChecks,
  ...communityChecks,
  ...qualityChecks,
  ...safetyChecks,
  ...releaseChecks,
  ...remoteChecks
];
function runChecks(input, checks = allChecks) {
  const findings = checks.map((check2) => {
    let result;
    try {
      result = check2.run(input);
    } catch (err) {
      result = { status: "fail", detail: `check crashed: ${err.message}` };
    }
    return {
      id: check2.id,
      area: check2.area,
      weight: check2.weight,
      title: check2.title,
      fix: check2.fix,
      status: result.status,
      detail: result.detail
    };
  });
  const counted = findings.filter((f) => f.status !== "skip");
  const possible = counted.reduce((sum, f) => sum + f.weight, 0);
  const earned = counted.filter((f) => f.status === "pass").reduce((sum, f) => sum + f.weight, 0);
  const score = possible === 0 ? 0 : Math.floor(earned / possible * 100);
  return { score, earned, possible, findings };
}

// src/context.ts
import { execFileSync } from "child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join, posix as posix2, relative, sep } from "path";
var SKIP_DIRS = /* @__PURE__ */ new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".venv",
  "venv",
  "__pycache__",
  "vendor",
  "target",
  ".next"
]);
var MAX_FILES = 2e4;
var MAX_READ_BYTES = 1e6;
function toPosix(p) {
  return p.split(sep).join(posix2.sep);
}
function git(root, args) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024
    });
  } catch {
    return void 0;
  }
}
function walk(root) {
  const out = [];
  const stack = [root];
  while (stack.length > 0 && out.length < MAX_FILES) {
    const dir = stack.pop();
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile()) {
        out.push(toPosix(relative(root, full)));
      }
    }
  }
  return out;
}
function compareVersions(a, b) {
  const pa = a.replace(/^v/i, "").split(/[.-]/);
  const pb = b.replace(/^v/i, "").split(/[.-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? "";
    const y = pb[i] ?? "";
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isNaN(nx) && !Number.isNaN(ny) && x !== "" && y !== "") {
      if (nx !== ny) return nx - ny;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}
function isProbablyBinary(buf) {
  const n = Math.min(buf.length, 8e3);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}
function loadContext(root) {
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`Folder not found: ${root}. Pass the path of a repository folder.`);
  }
  const inside = git(root, ["rev-parse", "--is-inside-work-tree"])?.trim() === "true";
  let files;
  if (inside) {
    const listed = git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]);
    files = (listed ?? "").split("\0").filter((f) => f.length > 0 && existsSync(join(root, f))).slice(0, MAX_FILES);
  } else {
    files = walk(root);
  }
  files = [...new Set(files.map(toPosix))].sort();
  const fileSet = new Set(files);
  const tags = inside ? (git(root, ["tag", "--list"]) ?? "").split("\n").map((t) => t.trim()).filter(Boolean).sort((a, b) => compareVersions(b, a)) : [];
  const cache = /* @__PURE__ */ new Map();
  const read = (path) => {
    if (cache.has(path)) return cache.get(path);
    let text;
    try {
      const full = join(root, path);
      if (statSync(full).size <= MAX_READ_BYTES) {
        const buf = readFileSync(full);
        text = isProbablyBinary(buf) ? void 0 : buf.toString("utf8");
      }
    } catch {
      text = void 0;
    }
    cache.set(path, text);
    return text;
  };
  return {
    root,
    files,
    isGit: inside,
    tags,
    read,
    has: (path) => fileSet.has(path),
    find: (pattern) => files.find((f) => pattern.test(f)),
    findAll: (pattern) => files.filter((f) => pattern.test(f))
  };
}

// src/fix/index.ts
import { existsSync as existsSync2, mkdirSync, writeFileSync } from "fs";
import { basename, dirname, join as join2, resolve } from "path";

// src/fix/coc.ts
var CODE_OF_CONDUCT = "# Contributor Covenant Code of Conduct\n\n## Our Pledge\n\nWe as members, contributors, and leaders pledge to make participation in our community a harassment-free experience for everyone, regardless of age, body size, visible or invisible disability, ethnicity, sex characteristics, gender identity and expression, level of experience, education, socio-economic status, nationality, personal appearance, race, caste, color, religion, or sexual identity and orientation.\n\nWe pledge to act and interact in ways that contribute to an open, welcoming, diverse, inclusive, and healthy community.\n\n## Our Standards\n\nExamples of behavior that contributes to a positive environment for our community include:\n\n* Demonstrating empathy and kindness toward other people\n* Being respectful of differing opinions, viewpoints, and experiences\n* Giving and gracefully accepting constructive feedback\n* Accepting responsibility and apologizing to those affected by our mistakes, and learning from the experience\n* Focusing on what is best not just for us as individuals, but for the overall community\n\nExamples of unacceptable behavior include:\n\n* The use of sexualized language or imagery, and sexual attention or advances of any kind\n* Trolling, insulting or derogatory comments, and personal or political attacks\n* Public or private harassment\n* Publishing others' private information, such as a physical or email address, without their explicit permission\n* Other conduct which could reasonably be considered inappropriate in a professional setting\n\n## Enforcement Responsibilities\n\nCommunity leaders are responsible for clarifying and enforcing our standards of acceptable behavior and will take appropriate and fair corrective action in response to any behavior that they deem inappropriate, threatening, offensive, or harmful.\n\nCommunity leaders have the right and responsibility to remove, edit, or reject comments, commits, code, wiki edits, issues, and other contributions that are not aligned to this Code of Conduct, and will communicate reasons for moderation decisions when appropriate.\n\n## Scope\n\nThis Code of Conduct applies within all community spaces, and also applies when an individual is officially representing the community in public spaces. Examples of representing our community include using an official e-mail address, posting via an official social media account, or acting as an appointed representative at an online or offline event.\n\n## Enforcement\n\nInstances of abusive, harassing, or otherwise unacceptable behavior may be reported to the community leaders responsible for enforcement at __CONTACT__. All complaints will be reviewed and investigated promptly and fairly.\n\nAll community leaders are obligated to respect the privacy and security of the reporter of any incident.\n\n## Enforcement Guidelines\n\nCommunity leaders will follow these Community Impact Guidelines in determining the consequences for any action they deem in violation of this Code of Conduct:\n\n### 1. Correction\n\n**Community Impact**: Use of inappropriate language or other behavior deemed unprofessional or unwelcome in the community.\n\n**Consequence**: A private, written warning from community leaders, providing clarity around the nature of the violation and an explanation of why the behavior was inappropriate. A public apology may be requested.\n\n### 2. Warning\n\n**Community Impact**: A violation through a single incident or series of actions.\n\n**Consequence**: A warning with consequences for continued behavior. No interaction with the people involved, including unsolicited interaction with those enforcing the Code of Conduct, for a specified period of time. This includes avoiding interactions in community spaces as well as external channels like social media. Violating these terms may lead to a temporary or permanent ban.\n\n### 3. Temporary Ban\n\n**Community Impact**: A serious violation of community standards, including sustained inappropriate behavior.\n\n**Consequence**: A temporary ban from any sort of interaction or public communication with the community for a specified period of time. No public or private interaction with the people involved, including unsolicited interaction with those enforcing the Code of Conduct, is allowed during this period. Violating these terms may lead to a permanent ban.\n\n### 4. Permanent Ban\n\n**Community Impact**: Demonstrating a pattern of violation of community standards, including sustained inappropriate behavior, harassment of an individual, or aggression toward or disparagement of classes of individuals.\n\n**Consequence**: A permanent ban from any sort of public interaction within the community.\n\n## Attribution\n\nThis Code of Conduct is adapted from the [Contributor Covenant][homepage], version 2.1, available at [https://www.contributor-covenant.org/version/2/1/code_of_conduct.html][v2.1].\n\nCommunity Impact Guidelines were inspired by [Mozilla's code of conduct enforcement ladder][Mozilla CoC].\n\nFor answers to common questions about this code of conduct, see the FAQ at [https://www.contributor-covenant.org/faq][FAQ]. Translations are available at [https://www.contributor-covenant.org/translations][translations].\n\n[homepage]: https://www.contributor-covenant.org\n[v2.1]: https://www.contributor-covenant.org/version/2/1/code_of_conduct.html\n[Mozilla CoC]: https://github.com/mozilla/diversity\n[FAQ]: https://www.contributor-covenant.org/faq\n[translations]: https://www.contributor-covenant.org/translations\n";

// src/fix/templates.ts
var CHECKOUT = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1";
var SETUP_NODE = "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0";
var SETUP_PYTHON = "actions/setup-python@6d4fd22b20465ccc0f7354476588e8df7c9ca0e0 # v7.1.0";
var SETUP_GO = "actions/setup-go@d8cbb8045d7f43706b9177cceb36c1f91a6644d5 # v7.1.0";
var README = (v) => `# ${v.name}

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
var LICENSE_MIT = (v) => `MIT License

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
var SETUP_STEPS = {
  node: "npm ci\nnpm test",
  python: 'python -m venv .venv\n. .venv/bin/activate\npip install -e ".[dev]"\npytest',
  go: "go test ./...",
  generic: "# describe how to build and test the project"
};
var CONTRIBUTING = (v) => `# Contributing to ${v.name}

Thanks for wanting to help! Bug reports, ideas, docs fixes and code are all welcome.

## Reporting bugs and asking for features

Open an issue using one of the templates. Please search existing issues first.

## Making a change

1. Fork the repository and create a branch: \`git checkout -b fix/short-description\`.
2. Set up the project and run the tests:

   \`\`\`sh
${SETUP_STEPS[v.stack].split("\n").map((l) => `   ${l}`).join("\n")}
   \`\`\`

3. Make your change, with tests where it makes sense.
4. Add a line to \`CHANGELOG.md\` under "Unreleased".
5. Open a pull request and fill in the template.

Small pull requests are reviewed faster than big ones.

## Code of conduct

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).
`;
var SECURITY = (v) => `# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems in ${v.name}.

Report it privately instead: open the **Security** tab of this repository and click
**Report a vulnerability**. Include steps to reproduce and the impact you expect.

You should get a first reply within 7 days.
`;
var CHANGELOG = () => `# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- First version.
`;
var EDITORCONFIG = () => `root = true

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
var GITIGNORE = () => `# Dependencies and build output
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
var BUG_REPORT = () => `name: Bug report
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
var FEATURE_REQUEST = () => `name: Feature request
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
var PR_TEMPLATE = () => `## What does this change?

<!-- Describe the change and link the issue it fixes, e.g. "Fixes #12". -->

## Checklist

- [ ] Tests added or updated
- [ ] Docs updated if behaviour changed
- [ ] CHANGELOG.md updated
`;
var CI_STEPS = {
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
  generic: `      - run: echo "Add your build and test commands here"`
};
var CI = (v) => `name: CI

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
var TEMPLATES = [
  { path: "README.md", fixes: ["readme"], render: README },
  { path: "LICENSE", fixes: ["license"], render: LICENSE_MIT },
  { path: "CONTRIBUTING.md", fixes: ["contributing"], render: CONTRIBUTING },
  {
    path: "CODE_OF_CONDUCT.md",
    fixes: ["code-of-conduct"],
    render: () => CODE_OF_CONDUCT.replace(
      "__CONTACT__",
      "the project maintainers using the contact details on their GitHub profile"
    )
  },
  { path: "SECURITY.md", fixes: ["security-policy"], render: SECURITY },
  { path: "CHANGELOG.md", fixes: ["changelog"], render: CHANGELOG },
  { path: ".editorconfig", fixes: ["editorconfig"], render: EDITORCONFIG },
  { path: ".gitignore", fixes: ["gitignore"], render: GITIGNORE },
  { path: ".github/ISSUE_TEMPLATE/bug_report.yml", fixes: ["issue-templates"], render: BUG_REPORT },
  {
    path: ".github/ISSUE_TEMPLATE/feature_request.yml",
    fixes: ["issue-templates"],
    render: FEATURE_REQUEST
  },
  { path: ".github/PULL_REQUEST_TEMPLATE.md", fixes: ["pr-template"], render: PR_TEMPLATE },
  { path: ".github/workflows/ci.yml", fixes: ["ci"], render: CI }
];

// src/fix/index.ts
function detectStack(ctx) {
  if (ctx.has("package.json")) return "node";
  if (ctx.has("pyproject.toml") || ctx.has("requirements.txt") || ctx.has("setup.py")) {
    return "python";
  }
  if (ctx.has("go.mod")) return "go";
  return "generic";
}
function templateVars(ctx, overrides = {}) {
  let name = basename(resolve(ctx.root));
  let author;
  const pkg = ctx.read("package.json");
  if (pkg) {
    try {
      const json = JSON.parse(pkg);
      if (typeof json.name === "string" && json.name) name = json.name;
      if (typeof json.author === "string" && json.author)
        author = json.author.replace(/\s*<.*$/, "");
      else if (json.author && typeof json.author.name === "string") {
        author = json.author.name;
      }
    } catch {
    }
  }
  return {
    name,
    author: author ?? `The ${name} contributors`,
    year: (/* @__PURE__ */ new Date()).getFullYear(),
    stack: detectStack(ctx),
    ...overrides
  };
}
function planFixes(ctx, report) {
  const failed = new Set(report.findings.filter((f) => f.status === "fail").map((f) => f.id));
  return TEMPLATES.filter(
    (t) => t.fixes.some((id) => failed.has(id)) && !existsSync2(join2(ctx.root, t.path))
  ).map((t) => ({ path: t.path, fixes: t.fixes }));
}
function applyFixes(root, plan, vars) {
  const written = [];
  for (const item of plan) {
    const template = TEMPLATES.find((t) => t.path === item.path);
    if (!template) continue;
    const full = join2(root, item.path);
    if (existsSync2(full)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, template.render(vars), { flag: "wx" });
    written.push(item.path);
  }
  return written;
}

// src/report/index.ts
var AREAS = ["Docs", "Community", "Quality", "Safety", "Release", "Remote"];
function grade(score) {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 50) return "fair";
  return "needs work";
}
function badgeColor(score) {
  if (score >= 90) return "brightgreen";
  if (score >= 75) return "green";
  if (score >= 50) return "yellow";
  return "red";
}
function badgeMarkdown(score) {
  const url = `https://img.shields.io/badge/repolish-${score}%2F100-${badgeColor(score)}`;
  return `[![repolish score](${url})](https://github.com/Thinuda-GIT/repolish)`;
}
function style(color) {
  const wrap = (open, close) => (s) => color ? `\x1B[${open}m${s}\x1B[${close}m` : s;
  return {
    green: wrap(32, 39),
    red: wrap(31, 39),
    yellow: wrap(33, 39),
    dim: wrap(2, 22),
    bold: wrap(1, 22)
  };
}
function byArea(findings) {
  return AREAS.map((a) => [a, findings.filter((f) => f.area === a)]).filter(
    ([, list]) => list.some((f) => f.status !== "skip")
  );
}
function formatText(report, target, color = false) {
  const s = style(color);
  const lines = [];
  const scoreText = `${report.score}/100`;
  const paint = report.score >= 75 ? s.green : report.score >= 50 ? s.yellow : s.red;
  lines.push(`${s.bold("repolish")} ${s.dim(target)}`);
  lines.push(`Score: ${s.bold(paint(scoreText))} (${grade(report.score)})`);
  lines.push("");
  const noReadme = report.findings.some((f) => f.id === "readme" && f.status === "fail");
  for (const [area, list] of byArea(report.findings)) {
    lines.push(s.bold(area));
    for (const f of list) {
      if (f.status === "skip") continue;
      if (noReadme && f.id.startsWith("readme-")) continue;
      const mark = f.status === "pass" ? s.green("\u2713") : s.red("\u2717");
      const detail = f.detail ? s.dim(` (${f.detail})`) : "";
      lines.push(`  ${mark} ${f.title}${detail}`);
      if (f.status === "fail") lines.push(`      ${s.dim("\u2192")} ${f.fix}`);
      if (f.id === "readme" && noReadme) {
        const n = list.filter((x) => x.id.startsWith("readme-") && x.status === "fail").length;
        lines.push(`  ${s.red("\u2717")} ${n} more README checks ${s.dim("(add a README first)")}`);
      }
    }
    lines.push("");
  }
  const skipped = report.findings.filter((f) => f.status === "skip").length;
  if (skipped > 0) lines.push(s.dim(`${skipped} check(s) skipped because they do not apply.`));
  const failed = report.findings.filter((f) => f.status === "fail").length;
  if (failed > 0)
    lines.push(`Run ${s.bold("repolish fix")} to create missing files automatically.`);
  return lines.join("\n");
}
function formatMarkdown(report, target) {
  const lines = [];
  lines.push(`## repolish score: ${report.score}/100 (${grade(report.score)})`);
  lines.push("");
  lines.push(`Checked \`${target}\`. ${badgeMarkdown(report.score)}`);
  lines.push("");
  lines.push("| | Check | Area | Details |");
  lines.push("|---|---|---|---|");
  for (const f of report.findings) {
    if (f.status === "skip") continue;
    const mark = f.status === "pass" ? "\u2705" : "\u274C";
    const detail = f.status === "fail" ? f.fix : f.detail ?? "";
    lines.push(`| ${mark} | ${f.title} | ${f.area} | ${detail.replace(/\|/g, "\\|")} |`);
  }
  return lines.join("\n");
}
function formatJson(report, target) {
  return JSON.stringify({ target, grade: grade(report.score), ...report }, null, 2);
}

// src/index.ts
async function check(path, options = {}) {
  const ctx = loadContext(path);
  const remote = options.remote ? await fetchRemote(options.remote, options.token) : void 0;
  return runChecks({ ctx, remote }, allChecks);
}
export {
  allChecks,
  applyFixes,
  badgeMarkdown,
  check,
  detectLicense,
  detectStack,
  fetchRemote,
  formatJson,
  formatMarkdown,
  formatText,
  grade,
  loadContext,
  planFixes,
  runChecks,
  scanSecrets,
  templateVars,
  unpinnedActions
};
