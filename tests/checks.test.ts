import { describe, expect, it } from "vitest";
import { runChecks } from "../src/checks/index.js";
import { loadContext } from "../src/context.js";
import type { RemoteRepo } from "../src/types.js";
import { gitInit, makeRepo, PERFECT } from "./helpers.js";

function statusOf(root: string, id: string, remote?: RemoteRepo) {
  const report = runChecks({ ctx: loadContext(root), remote });
  const finding = report.findings.find((f) => f.id === id);
  if (!finding) throw new Error(`no check ${id}`);
  return finding;
}

describe("scoring", () => {
  it("gives the perfect fixture 100", () => {
    const root = makeRepo(PERFECT);
    gitInit(root, ["v0.9.0", "v1.0.0"]);
    const report = runChecks({ ctx: loadContext(root) });
    const failed = report.findings.filter((f) => f.status === "fail");
    expect(failed).toEqual([]);
    expect(report.score).toBe(100);
  });

  it("gives an empty folder a score under 10", () => {
    const report = runChecks({ ctx: loadContext(makeRepo({})) });
    expect(report.score).toBeLessThan(10);
  });

  it("lands a typical half-finished repo in the middle", () => {
    const root = makeRepo({
      "README.md":
        "# thing\n\nA thing that does some useful work for you.\n\n## Install\n\nnpm i thing\n",
      LICENSE: "MIT License\nPermission is hereby granted, free of charge",
      "src/index.js": "console.log(1)",
      "package.json": "{}",
    });
    const { score } = runChecks({ ctx: loadContext(root) });
    expect(score).toBeGreaterThan(20);
    expect(score).toBeLessThan(60);
  });

  it("does not count skipped checks", () => {
    const report = runChecks({ ctx: loadContext(makeRepo({ "README.md": "# x" })) });
    const remote = report.findings.filter((f) => f.area === "Remote");
    expect(remote.every((f) => f.status === "skip")).toBe(true);
    expect(report.possible).toBeLessThan(110);
  });

  it("turns a crashing check into a failure instead of throwing", () => {
    const report = runChecks({ ctx: loadContext(makeRepo({})) }, [
      {
        id: "boom",
        area: "Docs",
        weight: 1,
        title: "boom",
        fix: "",
        run: () => {
          throw new Error("kaput");
        },
      },
    ]);
    expect(report.findings[0]?.status).toBe("fail");
    expect(report.findings[0]?.detail).toContain("kaput");
  });
});

describe("docs checks", () => {
  it("finds a README in .github/ or docs/", () => {
    expect(statusOf(makeRepo({ ".github/README.md": "# x" }), "readme").status).toBe("pass");
    expect(statusOf(makeRepo({ "docs/readme.rst": "x" }), "readme").status).toBe("pass");
  });

  it("accepts setext and HTML titles", () => {
    expect(statusOf(makeRepo({ "README.md": "Title\n=====\n" }), "readme-title").status).toBe(
      "pass",
    );
    expect(
      statusOf(makeRepo({ "README.md": '<h1 align="center">Title</h1>' }), "readme-title").status,
    ).toBe("pass");
    expect(statusOf(makeRepo({ "README.md": "just text" }), "readme-title").status).toBe("fail");
  });

  it("ignores headings inside code blocks", () => {
    const root = makeRepo({ "README.md": "# x\n\n```md\n## Installation\n```\n" });
    expect(statusOf(root, "readme-install").status).toBe("fail");
  });

  it("tells badges and screenshots apart", () => {
    const badgeOnly = makeRepo({ "README.md": "# x\n![ci](https://img.shields.io/badge/a-b-c)" });
    expect(statusOf(badgeOnly, "readme-visual").status).toBe("fail");
    expect(statusOf(badgeOnly, "readme-badges").status).toBe("pass");
    const html = makeRepo({ "README.md": '# x\n<img src="demo.gif" width="600">' });
    expect(statusOf(html, "readme-visual").status).toBe("pass");
    const ref = makeRepo({ "README.md": "# x\n![demo][d]\n\n[d]: docs/demo.png" });
    expect(statusOf(ref, "readme-visual").status).toBe("pass");
  });

  it("reports broken relative links but ignores URLs and anchors", () => {
    const root = makeRepo({
      "README.md":
        "# x\n[a](docs/a.md) [b](missing.md) [c](https://x.y) [d](#top) [e](/docs/) [f](mailto:a@b.c) `[g](nope.md)`",
      "docs/a.md": "a",
    });
    const f = statusOf(root, "readme-links");
    expect(f.status).toBe("fail");
    expect(f.detail).toContain("missing.md");
    expect(f.detail).not.toContain("nope.md");
  });

  it("decodes encoded link paths", () => {
    const root = makeRepo({ "README.md": "# x\n[a](my%20file.md)", "my file.md": "a" });
    expect(statusOf(root, "readme-links").status).toBe("pass");
  });

  it("counts words outside code", () => {
    const code = "```\n" + "word ".repeat(500) + "\n```";
    const root = makeRepo({ "README.md": `# x\n${code}` });
    expect(statusOf(root, "readme-length").status).toBe("fail");
  });
});

describe("community checks", () => {
  it("detects the license type", () => {
    const f = statusOf(
      makeRepo({ "LICENSE.txt": "Apache License\nVersion 2.0, January 2004" }),
      "license",
    );
    expect(f.status).toBe("pass");
    expect(f.detail).toContain("Apache-2.0");
  });

  it("finds community files in .github", () => {
    const root = makeRepo({
      ".github/CONTRIBUTING.md": "x",
      ".github/CODE_OF_CONDUCT.md": "x",
      ".github/SECURITY.md": "x",
      ".github/pull_request_template.md": "x",
      ".github/ISSUE_TEMPLATE.md": "x",
    });
    for (const id of [
      "contributing",
      "code-of-conduct",
      "security-policy",
      "pr-template",
      "issue-templates",
    ]) {
      expect(statusOf(root, id).status, id).toBe("pass");
    }
  });
});

describe("quality checks", () => {
  it("finds tests in many languages", () => {
    for (const file of [
      "foo_test.go",
      "test_foo.py",
      "src/a.spec.ts",
      "spec/a_spec.rb",
      "__tests__/a.js",
    ]) {
      expect(statusOf(makeRepo({ [file]: "x" }), "tests").status, file).toBe("pass");
    }
    expect(statusOf(makeRepo({ "src/latest.js": "x" }), "tests").status).toBe("fail");
  });

  it("finds linters in config files, pyproject and CI", () => {
    expect(statusOf(makeRepo({ "pyproject.toml": "[tool.ruff]\n" }), "lint").status).toBe("pass");
    expect(
      statusOf(makeRepo({ ".github/workflows/ci.yml": "run: go vet ./..." }), "lint").status,
    ).toBe("pass");
    expect(statusOf(makeRepo({ "a.txt": "" }), "lint").status).toBe("fail");
  });

  it("only expects a lockfile when a manifest needs one", () => {
    expect(statusOf(makeRepo({ "a.txt": "" }), "lockfile").status).toBe("skip");
    expect(statusOf(makeRepo({ "package.json": "{}" }), "lockfile").status).toBe("fail");
    expect(statusOf(makeRepo({ "go.mod": "module x\n" }), "lockfile").status).toBe("skip");
    expect(
      statusOf(makeRepo({ "go.mod": "module x\nrequire a v1\n", "go.sum": "" }), "lockfile").status,
    ).toBe("pass");
  });
});

describe("release checks", () => {
  it("compares the manifest version with the newest tag", () => {
    const root = makeRepo({ "package.json": JSON.stringify({ version: "1.10.0" }) });
    gitInit(root, ["v1.9.0", "v1.10.0"]);
    expect(statusOf(root, "version-match").status).toBe("pass");

    const py = makeRepo({ "pyproject.toml": '[project]\nname = "x"\nversion = "2.0.0"\n' });
    gitInit(py, ["v1.0.0"]);
    const f = statusOf(py, "version-match");
    expect(f.status).toBe("fail");
    expect(f.detail).toContain("2.0.0");
  });

  it("skips tag checks outside git", () => {
    expect(statusOf(makeRepo({ "a.txt": "" }), "tags").status).toBe("skip");
  });
});

describe("remote checks", () => {
  const remote: RemoteRepo = {
    description: "A thing",
    homepage: "",
    topics: ["a", "b"],
    has_issues: true,
    license: { spdx_id: "MIT" },
  };

  it("uses GitHub metadata when given", () => {
    const root = makeRepo({});
    expect(statusOf(root, "remote-description", remote).status).toBe("pass");
    expect(statusOf(root, "remote-topics", remote).status).toBe("fail");
    expect(statusOf(root, "remote-homepage", remote).status).toBe("fail");
    expect(statusOf(root, "remote-license", remote).status).toBe("pass");
  });
});
