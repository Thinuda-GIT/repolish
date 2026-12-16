import type { RepoContext } from "../context.js";
import type { CheckResult } from "../types.js";

export const pass = (detail?: string): CheckResult => ({ status: "pass", detail });
export const fail = (detail?: string): CheckResult => ({ status: "fail", detail });
export const skip = (detail?: string): CheckResult => ({ status: "skip", detail });

/** A community file can live in the root, in `.github/` or in `docs/`. */
export function findCommunityFile(ctx: RepoContext, baseName: string): string | undefined {
  const pattern = new RegExp(`^(\\.github/|docs/)?${baseName}(\\.(md|markdown|rst|txt))?$`, "i");
  // Prefer the root copy if there is more than one.
  const matches = ctx.findAll(pattern).sort((a, b) => a.split("/").length - b.split("/").length);
  return matches[0];
}

/** Path of the main README, if any. */
export function findReadme(ctx: RepoContext): string | undefined {
  return findCommunityFile(ctx, "readme");
}

/** Remove fenced code blocks so that examples inside them are not mistaken for structure. */
export function stripCode(markdown: string): string {
  return markdown.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}

/** Markdown (`#`), setext and HTML headings, as plain text. */
export function headings(markdown: string): string[] {
  const text = stripCode(markdown);
  const out: string[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const atx = /^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line);
    if (atx?.[1]) out.push(atx[1]);
    const next = lines[i + 1];
    if (
      next !== undefined &&
      /^\s{0,3}(=+|-+)\s*$/.test(next) &&
      line.trim() &&
      !/^\s*[-*]/.test(line)
    ) {
      out.push(line.trim());
    }
  });
  for (const m of text.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)) {
    if (m[1]) out.push(m[1].replace(/<[^>]+>/g, "").trim());
  }
  return out;
}

/** True if any heading matches the pattern. */
export function hasHeading(markdown: string, pattern: RegExp): boolean {
  return headings(markdown).some((h) => pattern.test(h));
}

/** All image URLs in markdown or HTML. */
export function imageUrls(markdown: string): string[] {
  const text = stripCode(markdown);
  const urls: string[] = [];
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
    if (m[1]) urls.push(m[1]);
  }
  for (const m of text.matchAll(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    if (m[1]) urls.push(m[1]);
  }
  // Reference-style images: ![alt][ref] ... [ref]: url
  const refs = new Map<string, string>();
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

/** True for URLs that look like status badges. */
export function isBadgeUrl(url: string): boolean {
  return /shields\.io|badgen\.net|badge\.fury\.io|\/badges?\/|badge\.svg|\/badge(\?|$)|codecov\.io|coveralls\.io|travis-ci|circleci\.com.*svg|img\.shields/i.test(
    url,
  );
}

/** Count words in prose, leaving out code blocks, HTML tags and link targets. */
export function wordCount(markdown: string): number {
  const text = stripCode(markdown)
    .replace(/<[^>]+>/g, " ")
    .replace(/\]\([^)]*\)/g, "]")
    .replace(/[#>*_`[\]|-]/g, " ");
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
