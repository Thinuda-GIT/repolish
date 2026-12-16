import type { Area, Finding, Report } from "../types.js";

const AREAS: Area[] = ["Docs", "Community", "Quality", "Safety", "Release", "Remote"];

/** A word for the score, used in all report formats. */
export function grade(score: number): string {
  if (score >= 90) return "excellent";
  if (score >= 75) return "good";
  if (score >= 50) return "fair";
  return "needs work";
}

/** shields.io colour for a score. */
export function badgeColor(score: number): string {
  if (score >= 90) return "brightgreen";
  if (score >= 75) return "green";
  if (score >= 50) return "yellow";
  return "red";
}

/** Markdown for a static score badge. */
export function badgeMarkdown(score: number): string {
  const url = `https://img.shields.io/badge/repolish-${score}%2F100-${badgeColor(score)}`;
  return `[![repolish score](${url})](https://github.com/Thinuda-GIT/repolish)`;
}

interface Style {
  green(s: string): string;
  red(s: string): string;
  dim(s: string): string;
  yellow(s: string): string;
  bold(s: string): string;
}

function style(color: boolean): Style {
  const wrap = (open: number, close: number) => (s: string) =>
    color ? `\u001b[${open}m${s}\u001b[${close}m` : s;
  return {
    green: wrap(32, 39),
    red: wrap(31, 39),
    yellow: wrap(33, 39),
    dim: wrap(2, 22),
    bold: wrap(1, 22),
  };
}

function byArea(findings: Finding[]): [Area, Finding[]][] {
  return AREAS.map((a) => [a, findings.filter((f) => f.area === a)] as [Area, Finding[]]).filter(
    ([, list]) => list.some((f) => f.status !== "skip"),
  );
}

/** Human-readable report for the terminal. */
export function formatText(report: Report, target: string, color = false): string {
  const s = style(color);
  const lines: string[] = [];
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
      // Without a README the other README checks cannot pass; show them as one line.
      if (noReadme && f.id.startsWith("readme-")) continue;
      const mark = f.status === "pass" ? s.green("✓") : s.red("✗");
      const detail = f.detail ? s.dim(` (${f.detail})`) : "";
      lines.push(`  ${mark} ${f.title}${detail}`);
      if (f.status === "fail") lines.push(`      ${s.dim("→")} ${f.fix}`);
      if (f.id === "readme" && noReadme) {
        const n = list.filter((x) => x.id.startsWith("readme-") && x.status === "fail").length;
        lines.push(`  ${s.red("✗")} ${n} more README checks ${s.dim("(add a README first)")}`);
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

/** Markdown report, used for the GitHub Actions job summary. */
export function formatMarkdown(report: Report, target: string): string {
  const lines: string[] = [];
  lines.push(`## repolish score: ${report.score}/100 (${grade(report.score)})`);
  lines.push("");
  lines.push(`Checked \`${target}\`. ${badgeMarkdown(report.score)}`);
  lines.push("");
  lines.push("| | Check | Area | Details |");
  lines.push("|---|---|---|---|");
  for (const f of report.findings) {
    if (f.status === "skip") continue;
    const mark = f.status === "pass" ? "✅" : "❌";
    const detail = f.status === "fail" ? f.fix : (f.detail ?? "");
    lines.push(`| ${mark} | ${f.title} | ${f.area} | ${detail.replace(/\|/g, "\\|")} |`);
  }
  return lines.join("\n");
}

/** Machine-readable report. */
export function formatJson(report: Report, target: string): string {
  return JSON.stringify({ target, grade: grade(report.score), ...report }, null, 2);
}
