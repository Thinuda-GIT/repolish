import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";

/** Folders that are never scanned when the directory is not a git repository. */
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".venv",
  "venv",
  "__pycache__",
  "vendor",
  "target",
  ".next",
]);

/** Safety limit so a huge folder cannot make the tool hang. */
const MAX_FILES = 20_000;

/** Files larger than this are never read as text. */
const MAX_READ_BYTES = 1_000_000;

/** Everything a check needs to know about a repository, loaded once. */
export interface RepoContext {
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

function toPosix(p: string): string {
  return p.split(sep).join(posix.sep);
}

function git(root: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return undefined;
  }
}

function walk(root: string): string[] {
  const out: string[] = [];
  const stack: string[] = [root];
  while (stack.length > 0 && out.length < MAX_FILES) {
    const dir = stack.pop() as string;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) stack.push(full);
      } else if (entry.isFile()) {
        out.push(toPosix(relative(root, full)));
      }
    }
  }
  return out;
}

/** Compare two version-like tags so that v1.10.0 sorts after v1.9.0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(/[.-]/);
  const pb = b.replace(/^v/i, "").split(/[.-]/);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? "";
    const y = pb[i] ?? "";
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isNaN(nx) && !Number.isNaN(ny) && x !== "" && y !== "") {
      if (nx !== ny) return nx - ny;
    } else if (x !== y) {
      return x < y ? -1 : 1;
    }
  }
  return 0;
}

function isProbablyBinary(buf: Buffer): boolean {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

/**
 * Load a repository folder. Uses `git ls-files` when possible so that ignored
 * files are left out, and falls back to walking the folder otherwise.
 */
export function loadContext(root: string): RepoContext {
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`Folder not found: ${root}. Pass the path of a repository folder.`);
  }
  const inside = git(root, ["rev-parse", "--is-inside-work-tree"])?.trim() === "true";
  let files: string[];
  if (inside) {
    const listed = git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]);
    files = (listed ?? "")
      .split("\0")
      .filter((f) => f.length > 0 && existsSync(join(root, f)))
      .slice(0, MAX_FILES);
  } else {
    files = walk(root);
  }
  files = [...new Set(files.map(toPosix))].sort();
  const fileSet = new Set(files);

  const tags = inside
    ? (git(root, ["tag", "--list"]) ?? "")
        .split("\n")
        .map((t) => t.trim())
        .filter(Boolean)
        .sort((a, b) => compareVersions(b, a))
    : [];

  const cache = new Map<string, string | undefined>();
  const read = (path: string): string | undefined => {
    if (cache.has(path)) return cache.get(path);
    let text: string | undefined;
    try {
      const full = join(root, path);
      if (statSync(full).size <= MAX_READ_BYTES) {
        const buf = readFileSync(full);
        text = isProbablyBinary(buf) ? undefined : buf.toString("utf8");
      }
    } catch {
      text = undefined;
    }
    cache.set(path, text);
    return text;
  };

  return {
    root,
    files,
    isGit: inside,
    tags,
    read,
    has: (path) => fileSet.has(path),
    find: (pattern) => files.find((f) => pattern.test(f)),
    findAll: (pattern) => files.filter((f) => pattern.test(f)),
  };
}
