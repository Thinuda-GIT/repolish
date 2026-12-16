import type { RepoContext } from "../context.js";
import type { Check } from "../types.js";
import { fail, pass, skip } from "./util.js";

const CI_FILES =
  /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.yml|\.circleci\/config\.yml|azure-pipelines\.yml|\.travis\.yml|Jenkinsfile|bitbucket-pipelines\.yml|\.woodpecker\.ya?ml|\.drone\.yml)$/i;

const TEST_PATHS =
  /(^|\/)(tests?|__tests__|specs?|testing)\/|\.(test|spec)\.[cm]?[jt]sx?$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$|_spec\.rb$|Tests?\.(cs|java|kt|swift)$/i;

const LINT_FILES =
  /(^|\/)(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.[a-z]+)?|biome\.jsonc?|\.prettierrc(\.[a-z]+)?|prettier\.config\.[cm]?js|\.?ruff\.toml|\.flake8|\.pylintrc|\.golangci\.ya?ml|\.rubocop\.yml|\.stylelintrc(\.[a-z]+)?|deno\.jsonc?|rustfmt\.toml|clippy\.toml|\.swiftlint\.yml|\.pre-commit-config\.yaml)$/i;

const LINT_COMMANDS =
  /\b(eslint|ruff|flake8|pylint|golangci-lint|staticcheck|go vet|gofmt|clippy|rubocop|biome|prettier|black|mypy|npm run lint|pnpm lint|yarn lint)\b/i;

/** The CI configuration files of a repository. */
export function ciFiles(ctx: RepoContext): string[] {
  return ctx.findAll(CI_FILES);
}

/** Which lockfile a root-level manifest expects, if any. */
export function expectedLockfiles(ctx: RepoContext): { manifest: string; locks: string[] }[] {
  const out: { manifest: string; locks: string[] }[] = [];
  if (ctx.has("package.json")) {
    out.push({
      manifest: "package.json",
      locks: [
        "package-lock.json",
        "npm-shrinkwrap.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "bun.lockb",
        "bun.lock",
      ],
    });
  }
  if (ctx.has("go.mod") && /^\s*require\b/m.test(ctx.read("go.mod") ?? "")) {
    out.push({ manifest: "go.mod", locks: ["go.sum"] });
  }
  if (
    ctx.has("Cargo.toml") &&
    (ctx.has("src/main.rs") || /\[\[bin\]\]/.test(ctx.read("Cargo.toml") ?? ""))
  ) {
    out.push({ manifest: "Cargo.toml", locks: ["Cargo.lock"] });
  }
  if (ctx.has("Gemfile")) out.push({ manifest: "Gemfile", locks: ["Gemfile.lock"] });
  return out;
}

export const qualityChecks: Check[] = [
  {
    id: "ci",
    area: "Quality",
    weight: 8,
    title: "Has continuous integration",
    fix: "Add a workflow in .github/workflows/ that runs your tests on every push and pull request. `repolish fix` writes one for Node, Python and Go.",
    run: ({ ctx }) => {
      const files = ciFiles(ctx);
      return files.length > 0 ? pass(files.join(", ")) : fail();
    },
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
    },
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
    },
  },
  {
    id: "editorconfig",
    area: "Quality",
    weight: 1,
    title: "Has an .editorconfig",
    fix: "Add .editorconfig so every editor uses the same indentation and line endings.",
    run: ({ ctx }) => (ctx.has(".editorconfig") ? pass() : fail()),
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
    },
  },
];
