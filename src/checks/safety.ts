import type { RepoContext } from "../context.js";
import type { Check } from "../types.js";
import { fail, pass, skip } from "./util.js";

/** A pattern for a kind of credential. Values that match are never printed. */
interface SecretRule {
  name: string;
  pattern: RegExp;
}

export const SECRET_RULES: SecretRule[] = [
  { name: "AWS access key", pattern: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub token", pattern: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/ },
  { name: "GitHub fine-grained token", pattern: /\bgithub_pat_[A-Za-z0-9_]{50,}\b/ },
  { name: "Anthropic API key", pattern: /\bsk-ant-[A-Za-z0-9_-]{30,}/ },
  { name: "OpenAI API key", pattern: /\bsk-(proj-)?[A-Za-z0-9_-]{40,}/ },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Slack token", pattern: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Stripe live key", pattern: /\b(sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { name: "npm token", pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { name: "PyPI token", pattern: /\bpypi-AgEIcHlwaS5vcmc[A-Za-z0-9_-]{50,}/ },
  {
    name: "private key",
    pattern: /-----BEGIN (RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY( BLOCK)?-----/,
  },
];

/** Files that are allowed to look like env files because they hold examples only. */
const ENV_EXAMPLE = /\.(example|sample|template|dist|defaults?)$/i;

export interface SecretHit {
  file: string;
  line: number;
  rule: string;
}

/** Scan readable files for credentials. Returns locations only, never the matched value. */
export function scanSecrets(ctx: RepoContext, limit = 50): SecretHit[] {
  const hits: SecretHit[] = [];
  for (const file of ctx.files) {
    if (hits.length >= limit) break;
    const base = file.split("/").pop() ?? file;
    if (/^\.env(\..+)?$/i.test(base) && !ENV_EXAMPLE.test(base)) {
      hits.push({ file, line: 0, rule: "committed .env file" });
      continue;
    }
    const text = ctx.read(file);
    if (text === undefined) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length && hits.length < limit; i++) {
      const line = lines[i] ?? "";
      if (line.length > 5000) continue;
      for (const rule of SECRET_RULES) {
        if (rule.pattern.test(line)) {
          hits.push({ file, line: i + 1, rule: rule.name });
          break;
        }
      }
    }
  }
  return hits;
}

function workflows(ctx: RepoContext): string[] {
  return ctx.findAll(/^\.github\/workflows\/[^/]+\.ya?ml$/i);
}

/** `uses:` references in a workflow that are not pinned to a full commit SHA. */
export function unpinnedActions(yaml: string): string[] {
  const out: string[] = [];
  for (const m of yaml.matchAll(/^\s*(?:-\s*)?uses:\s*["']?([^"'\s#]+)/gm)) {
    const ref = m[1] ?? "";
    if (ref.startsWith("./") || ref.startsWith("docker://")) continue;
    const at = ref.lastIndexOf("@");
    const version = at >= 0 ? ref.slice(at + 1) : "";
    if (!/^[0-9a-f]{40}$/.test(version)) out.push(ref);
  }
  return out;
}

export const safetyChecks: Check[] = [
  {
    id: "gitignore",
    area: "Safety",
    weight: 3,
    title: ".gitignore keeps .env files out of git",
    fix: "Add a .gitignore with `.env` and `.env.*` (plus `!.env.example`) so secrets are never committed.",
    run: ({ ctx }) => {
      const text = ctx.read(".gitignore");
      if (text === undefined) return fail("no .gitignore");
      const coversEnv = text
        .split(/\r?\n/)
        .some((l) => /^\s*(\*\*\/)?\/?(\.env\*?|\.env\.\*|\*\.env|\.env\/?)\s*$/.test(l));
      return coversEnv ? pass() : fail(".gitignore does not list .env");
    },
  },
  {
    id: "no-secrets",
    area: "Safety",
    weight: 6,
    title: "No credentials found in files",
    fix: "Remove the credential, rotate it (assume it is leaked), and rewrite git history if it was ever pushed.",
    run: ({ ctx }) => {
      const hits = scanSecrets(ctx);
      if (hits.length === 0) return pass();
      const where = hits
        .slice(0, 5)
        .map((h) => (h.line ? `${h.file}:${h.line} (${h.rule})` : `${h.file} (${h.rule})`))
        .join(", ");
      return fail(`${hits.length} possible secret(s): ${where}${hits.length > 5 ? ", ..." : ""}`);
    },
  },
  {
    id: "workflow-permissions",
    area: "Safety",
    weight: 3,
    title: "GitHub workflows limit their token permissions",
    fix: "Add `permissions: contents: read` at the top of each workflow and raise it only in jobs that need more.",
    run: ({ ctx }) => {
      const files = workflows(ctx);
      if (files.length === 0) return skip("no GitHub workflows");
      const missing = files.filter((f) => !/^permissions\s*:/m.test(ctx.read(f) ?? ""));
      return missing.length === 0 ? pass() : fail(`missing in ${missing.join(", ")}`);
    },
  },
  {
    id: "actions-pinned",
    area: "Safety",
    weight: 3,
    title: "Third-party actions are pinned to a commit SHA",
    fix: "Replace `uses: owner/action@v1` with `uses: owner/action@<full commit sha> # v1` so a moved tag cannot change your CI.",
    run: ({ ctx }) => {
      const files = workflows(ctx);
      if (files.length === 0) return skip("no GitHub workflows");
      const unpinned = files.flatMap((f) => unpinnedActions(ctx.read(f) ?? ""));
      if (unpinned.length === 0) return pass();
      const unique = [...new Set(unpinned)];
      return fail(`${unique.slice(0, 3).join(", ")}${unique.length > 3 ? ", ..." : ""}`);
    },
  },
];
