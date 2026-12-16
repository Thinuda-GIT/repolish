import type { Check } from "../types.js";
import { fail, findCommunityFile, pass } from "./util.js";

/** Guess the SPDX id of a license text. Returns undefined when it is not recognised. */
export function detectLicense(text: string): string | undefined {
  const t = text.replace(/\s+/g, " ");
  if (/Permission is hereby granted, free of charge/i.test(t)) return "MIT";
  if (/Apache License/i.test(t) && /Version 2\.0/i.test(t)) return "Apache-2.0";
  if (/GNU AFFERO GENERAL PUBLIC LICENSE/i.test(t)) return "AGPL-3.0";
  if (/GNU LESSER GENERAL PUBLIC LICENSE/i.test(t)) return "LGPL";
  if (/GNU GENERAL PUBLIC LICENSE/i.test(t)) {
    return /Version 3/i.test(t) ? "GPL-3.0" : /Version 2/i.test(t) ? "GPL-2.0" : "GPL";
  }
  if (/Mozilla Public License,? (Version )?2\.0/i.test(t)) return "MPL-2.0";
  if (/This is free and unencumbered software released into the public domain/i.test(t)) {
    return "Unlicense";
  }
  if (/Permission to use, copy, modify, and\/or distribute this software/i.test(t)) return "ISC";
  if (/Redistribution and use in source and binary forms/i.test(t)) {
    return /Neither the name/i.test(t) ? "BSD-3-Clause" : "BSD-2-Clause";
  }
  if (/Boost Software License/i.test(t)) return "BSL-1.0";
  if (/CC0 1\.0 Universal/i.test(t)) return "CC0-1.0";
  return undefined;
}

export const communityChecks: Check[] = [
  {
    id: "license",
    area: "Community",
    weight: 8,
    title: "Has a LICENSE file",
    fix: "Without a license nobody may legally use your code. Add LICENSE (MIT is a common choice): `repolish fix`.",
    run: ({ ctx }) => {
      const path = ctx.find(/^(licen[cs]e|copying)(\.[a-z]+)?$/i);
      if (!path) return fail();
      const spdx = detectLicense(ctx.read(path) ?? "");
      return pass(spdx ? `${path} (${spdx})` : `${path} (license type not recognised)`);
    },
  },
  {
    id: "contributing",
    area: "Community",
    weight: 4,
    title: "Has contributing guidelines",
    fix: "Add CONTRIBUTING.md explaining how to set up the project, run tests and open a pull request.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "contributing");
      return p ? pass(p) : fail();
    },
  },
  {
    id: "code-of-conduct",
    area: "Community",
    weight: 3,
    title: "Has a code of conduct",
    fix: "Add CODE_OF_CONDUCT.md. The Contributor Covenant is the most common: `repolish fix`.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "code[_-]of[_-]conduct");
      return p ? pass(p) : fail();
    },
  },
  {
    id: "security-policy",
    area: "Community",
    weight: 3,
    title: "Has a security policy",
    fix: "Add SECURITY.md telling people how to report vulnerabilities privately.",
    run: ({ ctx }) => {
      const p = findCommunityFile(ctx, "security");
      return p ? pass(p) : fail();
    },
  },
  {
    id: "issue-templates",
    area: "Community",
    weight: 3,
    title: "Has issue templates",
    fix: "Add bug report and feature request forms in .github/ISSUE_TEMPLATE/.",
    run: ({ ctx }) => {
      const p = ctx.find(/^\.github\/(ISSUE_TEMPLATE\/.+|ISSUE_TEMPLATE\.md)$/i);
      return p ? pass() : fail();
    },
  },
  {
    id: "pr-template",
    area: "Community",
    weight: 2,
    title: "Has a pull request template",
    fix: "Add .github/PULL_REQUEST_TEMPLATE.md with a short checklist for contributors.",
    run: ({ ctx }) => {
      const p = ctx.find(
        /^(\.github\/|docs\/)?(pull_request_template(\.md)?|PULL_REQUEST_TEMPLATE\/.+)$/i,
      );
      return p ? pass(p) : fail();
    },
  },
];
