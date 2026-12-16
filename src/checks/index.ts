import type { Check, CheckInput, Finding, Report } from "../types.js";
import { communityChecks } from "./community.js";
import { docsChecks } from "./docs.js";
import { qualityChecks } from "./quality.js";
import { releaseChecks } from "./release.js";
import { remoteChecks } from "./remote.js";
import { safetyChecks } from "./safety.js";

/** Every check, in report order. */
export const allChecks: Check[] = [
  ...docsChecks,
  ...communityChecks,
  ...qualityChecks,
  ...safetyChecks,
  ...releaseChecks,
  ...remoteChecks,
];

/** Run all checks and compute the score. Skipped checks do not count either way. */
export function runChecks(input: CheckInput, checks: Check[] = allChecks): Report {
  const findings: Finding[] = checks.map((check) => {
    let result;
    try {
      result = check.run(input);
    } catch (err) {
      result = { status: "fail" as const, detail: `check crashed: ${(err as Error).message}` };
    }
    return {
      id: check.id,
      area: check.area,
      weight: check.weight,
      title: check.title,
      fix: check.fix,
      status: result.status,
      detail: result.detail,
    };
  });
  const counted = findings.filter((f) => f.status !== "skip");
  const possible = counted.reduce((sum, f) => sum + f.weight, 0);
  const earned = counted.filter((f) => f.status === "pass").reduce((sum, f) => sum + f.weight, 0);
  const score = possible === 0 ? 0 : Math.floor((earned / possible) * 100);
  return { score, earned, possible, findings };
}
