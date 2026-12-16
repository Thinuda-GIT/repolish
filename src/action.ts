import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { check } from "./index.js";
import { formatMarkdown, formatText } from "./report/index.js";

/** GitHub passes action inputs as INPUT_<NAME> environment variables. */
function input(name: string): string {
  return (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim();
}

async function main(): Promise<void> {
  const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
  const target = resolve(workspace, input("path") || ".");
  const minScore = Number(input("min-score") || "0");
  if (!Number.isInteger(minScore) || minScore < 0 || minScore > 100) {
    throw new Error("min-score must be a whole number from 0 to 100");
  }
  const remote = input("remote") || undefined;
  const token = input("token") || undefined;

  const report = await check(target, { remote, token });
  console.log(formatText(report, target, false));

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${formatMarkdown(report, target)}\n`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `score=${report.score}\n`);
  }
  if (report.score < minScore) {
    console.log(`::error::repolish score ${report.score} is below the minimum of ${minScore}`);
    process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.log(`::error::${(err as Error).message}`);
  process.exitCode = 1;
});
