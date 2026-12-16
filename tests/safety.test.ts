import { describe, expect, it } from "vitest";
import { runChecks } from "../src/checks/index.js";
import { scanSecrets, unpinnedActions } from "../src/checks/safety.js";
import { loadContext } from "../src/context.js";
import { formatJson, formatText } from "../src/report/index.js";
import { makeRepo } from "./helpers.js";

// Fake credentials are assembled at runtime so that this test file itself
// never contains anything that looks like a real secret.
const FAKE_GITHUB = ["gh", "p_", "a".repeat(36)].join("");
const FAKE_AWS = ["AK", "IA", "ABCDEFGHIJKLMNOP"].join("");
const FAKE_ANTHROPIC = ["sk", "-ant-", "x".repeat(40)].join("");
const FAKE_KEY = ["-----BEGIN ", "RSA PRIVATE", " KEY-----"].join("");

describe("secret scan", () => {
  it("finds common credential formats and reports their location", () => {
    const root = makeRepo({
      "config.js": `const token = "${FAKE_GITHUB}";`,
      "deploy/aws.txt": `line one\nkey=${FAKE_AWS}\n`,
      "ai.py": `KEY = "${FAKE_ANTHROPIC}"`,
      id_rsa: `${FAKE_KEY}\nabc`,
      "clean.txt": "nothing to see",
    });
    const hits = scanSecrets(loadContext(root));
    expect(hits.map((h) => `${h.file}:${h.line}`).sort()).toEqual([
      "ai.py:1",
      "config.js:1",
      "deploy/aws.txt:2",
      "id_rsa:1",
    ]);
  });

  it("never prints the secret value in any report format", () => {
    const root = makeRepo({ "config.js": `const token = "${FAKE_GITHUB}";` });
    const report = runChecks({ ctx: loadContext(root) });
    const finding = report.findings.find((f) => f.id === "no-secrets");
    expect(finding?.status).toBe("fail");
    expect(finding?.detail).toContain("config.js:1");
    for (const out of [formatText(report, root), formatJson(report, root)]) {
      expect(out).not.toContain(FAKE_GITHUB);
      expect(out).not.toContain(FAKE_GITHUB.slice(4, 20));
    }
  });

  it("flags committed .env files but not examples", () => {
    const root = makeRepo({ ".env": "A=1", ".env.example": "A=", "app/.env.local": "B=2" });
    const hits = scanSecrets(loadContext(root));
    expect(hits.map((h) => h.file).sort()).toEqual([".env", "app/.env.local"]);
  });

  it("skips binary files", () => {
    const root = makeRepo({ "img.bin": `\u0000\u0000${FAKE_GITHUB}` });
    expect(scanSecrets(loadContext(root))).toEqual([]);
  });

  it("stops at the limit", () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 10; i++) files[`f${i}.txt`] = FAKE_AWS;
    expect(scanSecrets(loadContext(makeRepo(files)), 3)).toHaveLength(3);
  });
});

describe("workflow safety", () => {
  it("finds actions that are not pinned to a SHA", () => {
    const yaml = `
steps:
  - uses: actions/checkout@v4
  - uses: "actions/setup-node@0123456789abcdef0123456789abcdef01234567" # v4
  - uses: ./local
  - uses: docker://alpine:3
  - name: x
    uses: owner/repo/path@main
`;
    expect(unpinnedActions(yaml)).toEqual(["actions/checkout@v4", "owner/repo/path@main"]);
  });

  it("requires a top-level permissions block", () => {
    const root = makeRepo({
      ".github/workflows/a.yml": "on: push\npermissions:\n  contents: read\n",
      ".github/workflows/b.yml": "on: push\njobs:\n  x:\n    permissions: write-all\n",
    });
    const f = runChecks({ ctx: loadContext(root) }).findings.find(
      (x) => x.id === "workflow-permissions",
    );
    expect(f?.status).toBe("fail");
    expect(f?.detail).toContain("b.yml");
  });

  it("wants .env in .gitignore", () => {
    const status = (gi: string) =>
      runChecks({ ctx: loadContext(makeRepo({ ".gitignore": gi })) }).findings.find(
        (x) => x.id === "gitignore",
      )?.status;
    expect(status("node_modules\n")).toBe("fail");
    expect(status(".env\n")).toBe("pass");
    expect(status("*.env\n")).toBe("pass");
    expect(status(".env*\n")).toBe("pass");
  });
});
