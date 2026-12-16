import {
  check,
  formatMarkdown,
  formatText
} from "./chunk-2LRNPHDP.js";

// src/action.ts
import { appendFileSync } from "fs";
import { resolve } from "path";
function input(name) {
  return (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim();
}
async function main() {
  const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
  const target = resolve(workspace, input("path") || ".");
  const minScore = Number(input("min-score") || "0");
  if (!Number.isInteger(minScore) || minScore < 0 || minScore > 100) {
    throw new Error("min-score must be a whole number from 0 to 100");
  }
  const remote = input("remote") || void 0;
  const token = input("token") || void 0;
  const report = await check(target, { remote, token });
  console.log(formatText(report, target, false));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${formatMarkdown(report, target)}
`);
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `score=${report.score}
`);
  }
  if (report.score < minScore) {
    console.log(`::error::repolish score ${report.score} is below the minimum of ${minScore}`);
    process.exitCode = 1;
  }
}
main().catch((err) => {
  console.log(`::error::${err.message}`);
  process.exitCode = 1;
});
