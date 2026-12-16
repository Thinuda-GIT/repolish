#!/usr/bin/env node
import { resolve } from "node:path";
import { Command, InvalidArgumentError } from "commander";
import { check } from "./index.js";
import { loadContext } from "./context.js";
import { runChecks } from "./checks/index.js";
import { applyFixes, planFixes, templateVars } from "./fix/index.js";
import { badgeMarkdown, formatJson, formatMarkdown, formatText } from "./report/index.js";
import { VERSION } from "./version.js";

function parseScore(value: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100) {
    throw new InvalidArgumentError("must be a whole number from 0 to 100");
  }
  return n;
}

const useColor = (opts: { color?: boolean }) =>
  opts.color !== false &&
  !process.env.NO_COLOR &&
  (process.stdout.isTTY === true || Boolean(process.env.FORCE_COLOR));

const program = new Command();

program
  .name("repolish")
  .description("Score how ready a repository is for open source, and fix what is missing.")
  .version(VERSION);

program
  .command("check", { isDefault: true })
  .description("check a repository and print its score")
  .argument("[path]", "repository folder", ".")
  .option("--json", "print the report as JSON")
  .option("--markdown", "print the report as Markdown")
  .option("--min-score <n>", "exit with code 1 when the score is below n", parseScore)
  .option("--remote <owner/repo>", "also check GitHub settings (description, topics ...)")
  .option("--no-color", "disable colours")
  .action(
    async (
      path: string,
      opts: {
        json?: boolean;
        markdown?: boolean;
        minScore?: number;
        remote?: string;
        color?: boolean;
      },
    ) => {
      const target = resolve(path);
      const report = await check(target, {
        remote: opts.remote,
        token: process.env.GITHUB_TOKEN || undefined,
      });
      if (opts.json) console.log(formatJson(report, target));
      else if (opts.markdown) console.log(formatMarkdown(report, target));
      else console.log(formatText(report, target, useColor(opts)));
      if (opts.minScore !== undefined && report.score < opts.minScore) {
        console.error(`\nScore ${report.score} is below the minimum of ${opts.minScore}.`);
        process.exitCode = 1;
      }
    },
  );

program
  .command("fix")
  .description("create missing files from templates (never overwrites existing files)")
  .argument("[path]", "repository folder", ".")
  .option("--dry-run", "only list the files that would be created")
  .option("--author <name>", "copyright holder for a new LICENSE")
  .action((path: string, opts: { dryRun?: boolean; author?: string }) => {
    const root = resolve(path);
    const ctx = loadContext(root);
    const plan = planFixes(ctx, runChecks({ ctx }));
    if (plan.length === 0) {
      console.log("Nothing to create: every file repolish can generate is already there.");
      return;
    }
    if (opts.dryRun) {
      console.log("These files would be created:");
      for (const p of plan) console.log(`  + ${p.path}`);
      console.log("\nRun without --dry-run to create them.");
      return;
    }
    const vars = templateVars(ctx, opts.author ? { author: opts.author } : {});
    const written = applyFixes(root, plan, vars);
    for (const p of written) console.log(`  + ${p}`);
    console.log(
      `\nCreated ${written.length} file(s). Review them, fill in the placeholders, and commit.`,
    );
  });

program
  .command("badge")
  .description("print a Markdown badge with the current score")
  .argument("[path]", "repository folder", ".")
  .action(async (path: string) => {
    const report = await check(resolve(path));
    console.log(badgeMarkdown(report.score));
  });

program.parseAsync().catch((err: unknown) => {
  console.error(`repolish: ${(err as Error).message}`);
  process.exitCode = 2;
});
