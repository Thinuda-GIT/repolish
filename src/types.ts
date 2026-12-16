import type { RepoContext } from "./context.js";

/** The group a check belongs to, used to organise the report. */
export type Area = "Docs" | "Community" | "Quality" | "Safety" | "Release" | "Remote";

/** Outcome of running one check. */
export type Status = "pass" | "fail" | "skip";

export interface CheckResult {
  status: Status;
  /** Short extra detail, e.g. which file was found or what is missing. Never contains secret values. */
  detail?: string;
}

/** Public repository metadata from the GitHub REST API (only the fields repolish uses). */
export interface RemoteRepo {
  description: string | null;
  homepage: string | null;
  topics?: string[];
  has_issues: boolean;
  has_discussions?: boolean;
  license: { spdx_id: string | null } | null;
}

/** Input handed to every check. */
export interface CheckInput {
  ctx: RepoContext;
  remote?: RemoteRepo;
}

export interface Check {
  /** Stable id, used in JSON output and to look up a fix. */
  id: string;
  area: Area;
  /** How much the check counts towards the score. */
  weight: number;
  /** What a passing repository has, in plain words. */
  title: string;
  /** How to fix a failure. */
  fix: string;
  run(input: CheckInput): CheckResult;
}

/** A check together with its result. */
export interface Finding {
  id: string;
  area: Area;
  weight: number;
  title: string;
  fix: string;
  status: Status;
  detail?: string;
}

export interface Report {
  /** Score out of 100, rounded down. */
  score: number;
  /** Points earned and points possible (skipped checks are not counted). */
  earned: number;
  possible: number;
  findings: Finding[];
}
