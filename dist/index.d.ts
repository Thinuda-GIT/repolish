/** Everything a check needs to know about a repository, loaded once. */
interface RepoContext {
    /** Absolute path of the repository root. */
    root: string;
    /** Repository files as POSIX-style relative paths, sorted. */
    files: string[];
    /** True when the folder is a git work tree. */
    isGit: boolean;
    /** Git tags, newest version first (empty when not a git repo). */
    tags: string[];
    /** Read a file as UTF-8 text. Returns undefined for missing, binary or very large files. */
    read(path: string): string | undefined;
    /** True if the relative path exists in the file list. */
    has(path: string): boolean;
    /** Find the first file whose path matches the pattern (case-insensitive by default). */
    find(pattern: RegExp): string | undefined;
    /** All files whose path matches the pattern. */
    findAll(pattern: RegExp): string[];
}
/**
 * Load a repository folder. Uses `git ls-files` when possible so that ignored
 * files are left out, and falls back to walking the folder otherwise.
 */
declare function loadContext(root: string): RepoContext;

/** The group a check belongs to, used to organise the report. */
type Area = "Docs" | "Community" | "Quality" | "Safety" | "Release" | "Remote";
/** Outcome of running one check. */
type Status = "pass" | "fail" | "skip";
interface CheckResult {
    status: Status;
    /** Short extra detail, e.g. which file was found or what is missing. Never contains secret values. */
    detail?: string;
}
/** Public repository metadata from the GitHub REST API (only the fields repolish uses). */
interface RemoteRepo {
    description: string | null;
    homepage: string | null;
    topics?: string[];
    has_issues: boolean;
    has_discussions?: boolean;
    license: {
        spdx_id: string | null;
    } | null;
}
/** Input handed to every check. */
interface CheckInput {
    ctx: RepoContext;
    remote?: RemoteRepo;
}
interface Check {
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
interface Finding {
    id: string;
    area: Area;
    weight: number;
    title: string;
    fix: string;
    status: Status;
    detail?: string;
}
interface Report {
    /** Score out of 100, rounded down. */
    score: number;
    /** Points earned and points possible (skipped checks are not counted). */
    earned: number;
    possible: number;
    findings: Finding[];
}

/** Every check, in report order. */
declare const allChecks: Check[];
/** Run all checks and compute the score. Skipped checks do not count either way. */
declare function runChecks(input: CheckInput, checks?: Check[]): Report;

/** Guess the SPDX id of a license text. Returns undefined when it is not recognised. */
declare function detectLicense(text: string): string | undefined;

/** Fetch public repository metadata. Uses `token` only for the Authorization header; it is never logged. */
declare function fetchRemote(slug: string, token?: string, fetchImpl?: typeof fetch): Promise<RemoteRepo>;

interface SecretHit {
    file: string;
    line: number;
    rule: string;
}
/** Scan readable files for credentials. Returns locations only, never the matched value. */
declare function scanSecrets(ctx: RepoContext, limit?: number): SecretHit[];
/** `uses:` references in a workflow that are not pinned to a full commit SHA. */
declare function unpinnedActions(yaml: string): string[];

/** Values used to fill in templates. */
interface TemplateVars {
    /** Project name, usually the folder or package name. */
    name: string;
    /** Copyright holder for the LICENSE. */
    author: string;
    year: number;
    stack: Stack;
}
type Stack = "node" | "python" | "go" | "generic";

/** One file that `fix` will create. */
interface PlannedFile {
    path: string;
    fixes: string[];
}
/** Guess the main language of a repository from its root manifests. */
declare function detectStack(ctx: RepoContext): Stack;
/** Fill in template variables from the repository, with optional overrides. */
declare function templateVars(ctx: RepoContext, overrides?: Partial<TemplateVars>): TemplateVars;
/**
 * Decide which files to create for the failed checks in a report.
 * Files that already exist are never included, so `fix` cannot overwrite anything.
 */
declare function planFixes(ctx: RepoContext, report: Report): PlannedFile[];
/** Write the planned files. Refuses to touch a file that exists at write time. */
declare function applyFixes(root: string, plan: PlannedFile[], vars: TemplateVars): string[];

/** A word for the score, used in all report formats. */
declare function grade(score: number): string;
/** Markdown for a static score badge. */
declare function badgeMarkdown(score: number): string;
/** Human-readable report for the terminal. */
declare function formatText(report: Report, target: string, color?: boolean): string;
/** Markdown report, used for the GitHub Actions job summary. */
declare function formatMarkdown(report: Report, target: string): string;
/** Machine-readable report. */
declare function formatJson(report: Report, target: string): string;

interface CheckOptions {
    /** `owner/repo` to also check GitHub settings. */
    remote?: string;
    /** Token for the GitHub API (only needed for private repositories or high volume). */
    token?: string;
}
/** Check a repository folder and return its report. */
declare function check(path: string, options?: CheckOptions): Promise<Report>;

export { allChecks, applyFixes, badgeMarkdown, check, detectLicense, detectStack, fetchRemote, formatJson, formatMarkdown, formatText, grade, loadContext, planFixes, runChecks, scanSecrets, templateVars, unpinnedActions };
export type { Area, Check, CheckOptions, CheckResult, Finding, RemoteRepo, RepoContext, Report, Status };
