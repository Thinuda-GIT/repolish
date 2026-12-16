import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { detectLicense } from "../src/checks/community.js";
import { fetchRemote } from "../src/checks/remote.js";
import { manifestVersion, tagVersion } from "../src/checks/release.js";
import { headings, wordCount } from "../src/checks/util.js";
import { compareVersions, loadContext } from "../src/context.js";
import { check } from "../src/index.js";
import { badgeMarkdown, formatMarkdown, formatText, grade } from "../src/report/index.js";
import { VERSION } from "../src/version.js";
import { makeRepo, PERFECT } from "./helpers.js";

describe("helpers", () => {
  it("sorts versions numerically", () => {
    const tags = ["v1.2.0", "v1.10.0", "v1.9.3", "v0.1.0"];
    expect([...tags].sort((a, b) => compareVersions(b, a))).toEqual([
      "v1.10.0",
      "v1.9.3",
      "v1.2.0",
      "v0.1.0",
    ]);
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0.0-beta", "1.0.0-alpha")).toBeGreaterThan(0);
  });

  it("reads tag versions with prefixes", () => {
    expect(tagVersion("v1.2.3")).toBe("1.2.3");
    expect(tagVersion("pkg@1.2.3")).toBe("1.2.3");
  });

  it("finds manifest versions", () => {
    const cargo = makeRepo({ "Cargo.toml": '[package]\nname = "x"\nversion = "0.3.0"\n' });
    expect(manifestVersion(loadContext(cargo))?.version).toBe("0.3.0");
    expect(manifestVersion(loadContext(makeRepo({ "package.json": "{bad" })))).toBeUndefined();
  });

  it("recognises common licenses", () => {
    expect(detectLicense("GNU GENERAL PUBLIC LICENSE Version 3")).toBe("GPL-3.0");
    expect(
      detectLicense("Redistribution and use in source and binary forms ... Neither the name"),
    ).toBe("BSD-3-Clause");
    expect(detectLicense("Permission to use, copy, modify, and/or distribute this software")).toBe(
      "ISC",
    );
    expect(detectLicense("all rights reserved")).toBeUndefined();
  });

  it("parses headings and counts words", () => {
    expect(headings("# A\n## B ##\nC\n---\n<h2>D</h2>")).toEqual(["A", "B", "C", "D"]);
    expect(wordCount("one two [three](http://x) `four`")).toBe(4);
  });

  it("keeps the version in sync with package.json", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
      version: string;
    };
    expect(VERSION).toBe(pkg.version);
  });

  it("throws a helpful error for a missing folder", () => {
    expect(() => loadContext("/definitely/not/here")).toThrow(/Folder not found/);
  });
});

describe("reports", () => {
  it("grades and colours scores", () => {
    expect(grade(95)).toBe("excellent");
    expect(grade(80)).toBe("good");
    expect(grade(60)).toBe("fair");
    expect(grade(10)).toBe("needs work");
    expect(badgeMarkdown(80)).toContain("repolish-80%2F100-green");
  });

  it("formats text and markdown", async () => {
    const report = await check(makeRepo({}));
    const text = formatText(report, "demo", true);
    expect(text).toContain("\u001b[");
    expect(text).toContain("more README checks");
    const md = formatMarkdown(await check(makeRepo(PERFECT)), "demo");
    expect(md).toContain("| ✅ |");
  });
});

describe("remote", () => {
  const ok = (body: unknown, status = 200) =>
    vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("sends the token only as a header", async () => {
    const fetchImpl = ok({ description: "x", homepage: null, has_issues: true, license: null });
    await fetchRemote("a/b", "secret-token", fetchImpl as unknown as typeof fetch);
    const call = fetchImpl.mock.calls[0] as unknown as [
      string,
      { headers: Record<string, string> },
    ];
    expect(call[0]).toBe("https://api.github.com/repos/a/b");
    expect(call[1].headers.Authorization).toBe("Bearer secret-token");
  });

  it("explains 404 and rate limits", async () => {
    await expect(
      fetchRemote("a/b", undefined, ok({}, 404) as unknown as typeof fetch),
    ).rejects.toThrow(/not found/);
    await expect(
      fetchRemote("a/b", undefined, ok({}, 403) as unknown as typeof fetch),
    ).rejects.toThrow(/rate limit/);
    await expect(
      fetchRemote("a/b", undefined, ok({}, 500) as unknown as typeof fetch),
    ).rejects.toThrow(/500/);
    await expect(fetchRemote("not a slug")).rejects.toThrow(/owner\/repo/);
  });
});
