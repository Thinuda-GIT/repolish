import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import type { RepoContext } from "../context.js";
import type { Report } from "../types.js";
import { type Stack, TEMPLATES, type TemplateVars } from "./templates.js";

/** One file that `fix` will create. */
export interface PlannedFile {
  path: string;
  fixes: string[];
}

/** Guess the main language of a repository from its root manifests. */
export function detectStack(ctx: RepoContext): Stack {
  if (ctx.has("package.json")) return "node";
  if (ctx.has("pyproject.toml") || ctx.has("requirements.txt") || ctx.has("setup.py")) {
    return "python";
  }
  if (ctx.has("go.mod")) return "go";
  return "generic";
}

/** Fill in template variables from the repository, with optional overrides. */
export function templateVars(
  ctx: RepoContext,
  overrides: Partial<TemplateVars> = {},
): TemplateVars {
  let name = basename(resolve(ctx.root));
  let author: string | undefined;
  const pkg = ctx.read("package.json");
  if (pkg) {
    try {
      const json = JSON.parse(pkg) as { name?: unknown; author?: unknown };
      if (typeof json.name === "string" && json.name) name = json.name;
      if (typeof json.author === "string" && json.author)
        author = json.author.replace(/\s*<.*$/, "");
      else if (json.author && typeof (json.author as { name?: unknown }).name === "string") {
        author = (json.author as { name: string }).name;
      }
    } catch {
      // ignore invalid package.json
    }
  }
  return {
    name,
    author: author ?? `The ${name} contributors`,
    year: new Date().getFullYear(),
    stack: detectStack(ctx),
    ...overrides,
  };
}

/**
 * Decide which files to create for the failed checks in a report.
 * Files that already exist are never included, so `fix` cannot overwrite anything.
 */
export function planFixes(ctx: RepoContext, report: Report): PlannedFile[] {
  const failed = new Set(report.findings.filter((f) => f.status === "fail").map((f) => f.id));
  return TEMPLATES.filter(
    (t) => t.fixes.some((id) => failed.has(id)) && !existsSync(join(ctx.root, t.path)),
  ).map((t) => ({ path: t.path, fixes: t.fixes }));
}

/** Write the planned files. Refuses to touch a file that exists at write time. */
export function applyFixes(root: string, plan: PlannedFile[], vars: TemplateVars): string[] {
  const written: string[] = [];
  for (const item of plan) {
    const template = TEMPLATES.find((t) => t.path === item.path);
    if (!template) continue;
    const full = join(root, item.path);
    if (existsSync(full)) continue;
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, template.render(vars), { flag: "wx" });
    written.push(item.path);
  }
  return written;
}
