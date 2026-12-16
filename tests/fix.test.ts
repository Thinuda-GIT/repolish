import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runChecks } from "../src/checks/index.js";
import { loadContext } from "../src/context.js";
import { applyFixes, detectStack, planFixes, templateVars } from "../src/fix/index.js";
import { TEMPLATES } from "../src/fix/templates.js";
import { makeRepo } from "./helpers.js";

describe("fix", () => {
  it("creates every missing file and then has nothing left to do", () => {
    const root = makeRepo({ "package.json": JSON.stringify({ name: "demo", author: "Ada" }) });
    const ctx = loadContext(root);
    const plan = planFixes(ctx, runChecks({ ctx }));
    expect(plan.map((p) => p.path).sort()).toEqual(TEMPLATES.map((t) => t.path).sort());

    const written = applyFixes(root, plan, templateVars(ctx));
    expect(written).toHaveLength(plan.length);
    expect(readFileSync(join(root, "LICENSE"), "utf8")).toContain("Ada");
    expect(readFileSync(join(root, "README.md"), "utf8")).toMatch(/^# demo/);
    expect(readFileSync(join(root, ".github/workflows/ci.yml"), "utf8")).toContain("npm ci");

    const after = loadContext(root);
    expect(planFixes(after, runChecks({ ctx: after }))).toEqual([]);
  });

  it("never overwrites an existing file", () => {
    const root = makeRepo({ "README.md": "mine", "CONTRIBUTING.md": "mine too" });
    const ctx = loadContext(root);
    // Even if a plan names existing files, applyFixes must leave them alone.
    const plan = [
      { path: "README.md", fixes: ["readme"] },
      { path: "CONTRIBUTING.md", fixes: ["contributing"] },
      { path: "LICENSE", fixes: ["license"] },
    ];
    const written = applyFixes(root, plan, templateVars(ctx));
    expect(written).toEqual(["LICENSE"]);
    expect(readFileSync(join(root, "README.md"), "utf8")).toBe("mine");
    expect(readFileSync(join(root, "CONTRIBUTING.md"), "utf8")).toBe("mine too");
  });

  it("does not plan files that already exist", () => {
    const root = makeRepo({ ".gitignore": "node_modules\n" });
    const ctx = loadContext(root);
    const report = runChecks({ ctx });
    expect(report.findings.find((f) => f.id === "gitignore")?.status).toBe("fail");
    expect(planFixes(ctx, report).map((p) => p.path)).not.toContain(".gitignore");
  });

  it("detects the stack for the CI template", () => {
    expect(detectStack(loadContext(makeRepo({ "go.mod": "module x" })))).toBe("go");
    expect(detectStack(loadContext(makeRepo({ "pyproject.toml": "" })))).toBe("python");
    expect(detectStack(loadContext(makeRepo({ "a.txt": "" })))).toBe("generic");
  });

  it("uses a neutral copyright holder when no author is known", () => {
    const root = makeRepo({});
    const vars = templateVars(loadContext(root));
    expect(vars.author).toMatch(/^The .+ contributors$/);
    expect(templateVars(loadContext(root), { author: "Me" }).author).toBe("Me");
  });

  it("only pins actions to full commit SHAs in generated workflows", () => {
    const ci = TEMPLATES.find((t) => t.path.endsWith("ci.yml"));
    for (const stack of ["node", "python", "go", "generic"] as const) {
      const yaml = ci?.render({ name: "x", author: "x", year: 2026, stack }) ?? "";
      for (const m of yaml.matchAll(/uses:\s*(\S+)/g)) {
        expect(m[1]).toMatch(/@[0-9a-f]{40}$/);
      }
      expect(yaml).toMatch(/^permissions:/m);
    }
  });
});
