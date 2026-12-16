import type { RepoContext } from "../context.js";
import type { Check } from "../types.js";
import { fail, findCommunityFile, pass, skip } from "./util.js";

/** The version declared in a root manifest, if there is one. */
export function manifestVersion(ctx: RepoContext): { file: string; version: string } | undefined {
  const pkg = ctx.read("package.json");
  if (pkg) {
    try {
      const v = (JSON.parse(pkg) as { version?: unknown }).version;
      if (typeof v === "string" && v) return { file: "package.json", version: v };
    } catch {
      // invalid JSON: ignore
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
  return undefined;
}

/** Turn tags like `v1.2.0`, `1.2.0` or `pkg@1.2.0` into `1.2.0`. */
export function tagVersion(tag: string): string {
  const afterAt = tag.includes("@") ? tag.slice(tag.lastIndexOf("@") + 1) : tag;
  return afterAt.replace(/^v/i, "");
}

export const releaseChecks: Check[] = [
  {
    id: "changelog",
    area: "Release",
    weight: 4,
    title: "Has a changelog",
    fix: "Add CHANGELOG.md (see https://keepachangelog.com) so users can see what changed between versions.",
    run: ({ ctx }) => {
      const p =
        findCommunityFile(ctx, "changelog") ??
        findCommunityFile(ctx, "changes") ??
        findCommunityFile(ctx, "history") ??
        findCommunityFile(ctx, "news");
      return p ? pass(p) : fail();
    },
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
    },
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
      return tagged === declared.version
        ? pass(`${declared.file} ${declared.version}`)
        : fail(`${declared.file} says ${declared.version}, latest tag is ${latest}`);
    },
  },
];
