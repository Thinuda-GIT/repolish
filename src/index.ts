import { allChecks, runChecks } from "./checks/index.js";
import { fetchRemote } from "./checks/remote.js";
import { loadContext } from "./context.js";
import type { Report } from "./types.js";

export { allChecks, runChecks } from "./checks/index.js";
export { detectLicense } from "./checks/community.js";
export { fetchRemote } from "./checks/remote.js";
export { scanSecrets, unpinnedActions } from "./checks/safety.js";
export { loadContext } from "./context.js";
export type { RepoContext } from "./context.js";
export { applyFixes, detectStack, planFixes, templateVars } from "./fix/index.js";
export { badgeMarkdown, formatJson, formatMarkdown, formatText, grade } from "./report/index.js";
export type { Area, Check, CheckResult, Finding, RemoteRepo, Report, Status } from "./types.js";

export interface CheckOptions {
  /** `owner/repo` to also check GitHub settings. */
  remote?: string;
  /** Token for the GitHub API (only needed for private repositories or high volume). */
  token?: string;
}

/** Check a repository folder and return its report. */
export async function check(path: string, options: CheckOptions = {}): Promise<Report> {
  const ctx = loadContext(path);
  const remote = options.remote ? await fetchRemote(options.remote, options.token) : undefined;
  return runChecks({ ctx, remote }, allChecks);
}
