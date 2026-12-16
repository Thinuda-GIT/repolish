import type { Check, CheckInput, CheckResult, RemoteRepo } from "../types.js";
import { fail, pass, skip } from "./util.js";

function withRemote(fn: (remote: RemoteRepo) => CheckResult) {
  return ({ remote }: CheckInput) => (remote ? fn(remote) : skip("run with --remote owner/repo"));
}

export const remoteChecks: Check[] = [
  {
    id: "remote-description",
    area: "Remote",
    weight: 2,
    title: "GitHub description is set",
    fix: "On GitHub, click the gear next to About and add a one-sentence description.",
    run: withRemote((r) => (r.description?.trim() ? pass() : fail())),
  },
  {
    id: "remote-topics",
    area: "Remote",
    weight: 2,
    title: "GitHub topics are set (3 or more)",
    fix: "Add 5-10 topics in the About box so people can find the repository in search.",
    run: withRemote((r) => {
      const n = r.topics?.length ?? 0;
      return n >= 3 ? pass(`${n} topics`) : fail(`${n} topics`);
    }),
  },
  {
    id: "remote-homepage",
    area: "Remote",
    weight: 1,
    title: "GitHub website link is set",
    fix: "Add a website (docs, demo or package page) in the About box.",
    run: withRemote((r) => (r.homepage?.trim() ? pass() : fail())),
  },
  {
    id: "remote-issues",
    area: "Remote",
    weight: 1,
    title: "Issues are enabled",
    fix: "Enable Issues in Settings > General > Features so users can report bugs.",
    run: withRemote((r) => (r.has_issues ? pass() : fail())),
  },
  {
    id: "remote-license",
    area: "Remote",
    weight: 1,
    title: "GitHub detects the license",
    fix: "Use a standard license text so GitHub can detect it and show it in the sidebar.",
    run: withRemote((r) =>
      r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? pass(r.license.spdx_id) : fail(),
    ),
  },
];

/** Fetch public repository metadata. Uses `token` only for the Authorization header; it is never logged. */
export async function fetchRemote(
  slug: string,
  token?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<RemoteRepo> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(slug)) {
    throw new Error(`"${slug}" is not a repository. Use the form owner/repo.`);
  }
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "repolish",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchImpl(`https://api.github.com/repos/${slug}`, { headers });
  if (res.status === 404) {
    throw new Error(
      `Repository ${slug} was not found. If it is private, set the GITHUB_TOKEN environment variable.`,
    );
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error(
      "GitHub API rate limit reached. Wait an hour or set the GITHUB_TOKEN environment variable.",
    );
  }
  if (!res.ok) throw new Error(`GitHub API answered ${res.status} for ${slug}.`);
  return (await res.json()) as RemoteRepo;
}
