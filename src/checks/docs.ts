import { posix } from "node:path";
import type { Check, CheckInput } from "../types.js";
import {
  fail,
  findReadme,
  hasHeading,
  imageUrls,
  isBadgeUrl,
  pass,
  stripCode,
  wordCount,
} from "./util.js";

const MIN_WORDS = 300;

/** Run `fn` with the README text, or skip when there is no README (the `readme` check reports that). */
function withReadme(
  fn: (text: string, path: string, input: CheckInput) => ReturnType<Check["run"]>,
) {
  return (input: CheckInput) => {
    const path = findReadme(input.ctx);
    const text = path ? input.ctx.read(path) : undefined;
    if (!path || text === undefined) return fail("no README");
    return fn(text, path, input);
  };
}

/** Relative link targets in a markdown document (code blocks excluded). */
export function relativeLinks(markdown: string): string[] {
  const text = stripCode(markdown).replace(/`[^`\n]*`/g, "");
  const targets: string[] = [];
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g)) {
    if (m[1]) targets.push(m[1]);
  }
  for (const m of text.matchAll(/<(?:a|img)\b[^>]*\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
    if (m[1]) targets.push(m[1]);
  }
  for (const m of text.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?(\S+?)>?(?:\s+.*)?$/gm)) {
    if (m[1]) targets.push(m[1]);
  }
  return targets.filter((t) => !/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(t));
}

export const docsChecks: Check[] = [
  {
    id: "readme",
    area: "Docs",
    weight: 8,
    title: "Has a README",
    fix: "Create README.md in the repository root. `repolish fix` writes a starter one.",
    run: ({ ctx }) => {
      const path = findReadme(ctx);
      return path ? pass(path) : fail();
    },
  },
  {
    id: "readme-title",
    area: "Docs",
    weight: 2,
    title: "README starts with a title",
    fix: "Add a top-level heading with the project name, e.g. `# my-project`.",
    run: withReadme((text) => {
      const head = stripCode(text).split(/\r?\n/).slice(0, 40).join("\n");
      return /^\s{0,3}#\s+\S/m.test(head) || /<h1\b/i.test(head) || /^.+\n=+\s*$/m.test(head)
        ? pass()
        : fail("no level-1 heading near the top");
    }),
  },
  {
    id: "readme-description",
    area: "Docs",
    weight: 2,
    title: "README explains what the project does near the top",
    fix: "Under the title, add one or two sentences that say what the project does and who it is for.",
    run: withReadme((text) => {
      const lines = stripCode(text).split(/\r?\n/).slice(0, 40);
      const prose = lines.some((line) => {
        const plain = line
          .replace(/<[^>]+>/g, " ")
          .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
          .replace(/^\s*(#+|>|[-*+]|\d+\.)\s*/, "")
          .trim();
        return plain.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length >= 6;
      });
      return prose ? pass() : fail("no sentence found in the first 40 lines");
    }),
  },
  {
    id: "readme-install",
    area: "Docs",
    weight: 5,
    title: "README has an installation section",
    fix: 'Add a "## Installation" or "## Quick start" section with copy-paste commands.',
    run: withReadme((text) =>
      hasHeading(text, /install|getting started|quick ?start|set ?up|download|requirements/i)
        ? pass()
        : fail(),
    ),
  },
  {
    id: "readme-usage",
    area: "Docs",
    weight: 5,
    title: "README has a usage section",
    fix: 'Add a "## Usage" section with at least one real example.',
    run: withReadme((text) =>
      hasHeading(text, /usage|example|how to use|tutorial|commands|api|demo|guide/i)
        ? pass()
        : fail(),
    ),
  },
  {
    id: "readme-visual",
    area: "Docs",
    weight: 4,
    title: "README shows a screenshot, GIF or diagram",
    fix: "Add a screenshot or a short demo GIF of the project in action near the top of the README.",
    run: withReadme((text) => {
      const visuals = imageUrls(text).filter((u) => !isBadgeUrl(u));
      return visuals.length > 0 ? pass(visuals[0]) : fail();
    }),
  },
  {
    id: "readme-badges",
    area: "Docs",
    weight: 2,
    title: "README has status badges",
    fix: "Add badges for CI status, latest release and license (see https://shields.io).",
    run: withReadme((text) => {
      const badges = imageUrls(text).filter(isBadgeUrl);
      return badges.length > 0 ? pass(`${badges.length} badge(s)`) : fail();
    }),
  },
  {
    id: "readme-license",
    area: "Docs",
    weight: 2,
    title: "README mentions the license",
    fix: 'Add a short "## License" section at the end of the README.',
    run: withReadme((text) => (hasHeading(text, /licen[cs]e/i) ? pass() : fail())),
  },
  {
    id: "readme-length",
    area: "Docs",
    weight: 3,
    title: `README has enough detail (${MIN_WORDS}+ words)`,
    fix: "Explain why the project exists, its features, and how to use it. Short READMEs lose visitors.",
    run: withReadme((text) => {
      const n = wordCount(text);
      return n >= MIN_WORDS ? pass(`${n} words`) : fail(`${n} words`);
    }),
  },
  {
    id: "readme-links",
    area: "Docs",
    weight: 3,
    title: "README has no broken relative links",
    fix: "Fix or remove links that point to files that do not exist in the repository.",
    run: withReadme((text, path, { ctx }) => {
      const base = posix.dirname(path);
      const broken: string[] = [];
      for (const raw of relativeLinks(text)) {
        let target = raw.split("#")[0]?.split("?")[0] ?? "";
        if (!target) continue;
        try {
          target = decodeURIComponent(target);
        } catch {
          // keep the raw value
        }
        const resolved = target.startsWith("/")
          ? posix.normalize(target.slice(1))
          : posix.normalize(posix.join(base, target));
        const clean = resolved.replace(/\/$/, "");
        const exists =
          clean === "." || ctx.has(clean) || ctx.files.some((f) => f.startsWith(`${clean}/`));
        if (!exists) broken.push(raw);
      }
      if (broken.length === 0) return pass();
      return fail(`broken: ${broken.slice(0, 3).join(", ")}${broken.length > 3 ? ", ..." : ""}`);
    }),
  },
];
