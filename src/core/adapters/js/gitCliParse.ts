// Pure parsers for git CLI output. Kept separate from GitCliRepo so they can
// be tested without spawning git.
import type { Branch, Commit } from "@core/interfaces/types";

/**
 * git log format used by GitCliRepo. Run with -z, so every field and every
 * commit is separated by NUL. None of these fields can contain NUL, so the
 * output splits into exactly LOG_FIELD_COUNT tokens per commit.
 */
export const LOG_FORMAT =
  "%H%x00%P%x00%an%x00%ae%x00%at%x00%cn%x00%ce%x00%ct%x00%B";
export const LOG_FIELD_COUNT = 9;

/** for-each-ref format used by GitCliRepo, one ref per line. */
export const BRANCH_FORMAT = "%(refname)%00%(objectname)%00%(HEAD)%00%(symref)";

const HEADS_PREFIX = "refs/heads/";
const REMOTES_PREFIX = "refs/remotes/";

/** Parses `git log -z --format=LOG_FORMAT` output. Null if malformed. */
export function parseLog(stdout: string): Commit[] | null {
  if (stdout.length === 0) return [];

  const tokens = stdout.split("\0");
  // git may or may not end the output with a NUL.
  if (tokens.length % LOG_FIELD_COUNT === 1 && tokens.at(-1) === "") {
    tokens.pop();
  }
  if (tokens.length % LOG_FIELD_COUNT !== 0) return null;

  const commits: Commit[] = [];
  for (let i = 0; i < tokens.length; i += LOG_FIELD_COUNT) {
    const [oid, parents, an, ae, at, cn, ce, ct, message] = tokens.slice(
      i,
      i + LOG_FIELD_COUNT,
    ) as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      string,
    ];
    const authorTime = Number(at);
    const committerTime = Number(ct);
    if (
      oid.length === 0 ||
      !Number.isInteger(authorTime) ||
      !Number.isInteger(committerTime)
    ) {
      return null;
    }
    commits.push({
      oid,
      message: message.replace(/\n+$/, ""),
      author: { name: an, email: ae, timestamp: authorTime },
      committer: { name: cn, email: ce, timestamp: committerTime },
      parents: parents.length === 0 ? [] : parents.split(" "),
    });
  }
  return commits;
}

/**
 * Parses `git for-each-ref --format=BRANCH_FORMAT refs/heads refs/remotes`.
 * `remotes` is the output of `git remote`, used to split remote names that
 * contain a slash correctly. Symbolic refs such as origin/HEAD are skipped.
 */
export function parseBranches(stdout: string, remotes: string[]): Branch[] {
  // Longest first, so "team/a" wins over "team" for refs/remotes/team/a/x.
  const byLength = [...remotes].sort((a, b) => b.length - a.length);
  const branches: Branch[] = [];

  for (const line of stdout.split("\n")) {
    if (line.length === 0) continue;
    const [refname = "", oid = "", head = "", symref = ""] = line.split("\0");
    if (symref.length > 0 || oid.length === 0) continue;

    if (refname.startsWith(HEADS_PREFIX)) {
      branches.push({
        name: refname.slice(HEADS_PREFIX.length),
        current: head === "*",
        remote: null,
        oid,
      });
    } else if (refname.startsWith(REMOTES_PREFIX)) {
      const rest = refname.slice(REMOTES_PREFIX.length);
      const remote =
        byLength.find((r) => rest.startsWith(`${r}/`)) ??
        rest.slice(0, rest.indexOf("/"));
      if (remote.length === 0) continue;
      branches.push({
        name: rest.slice(remote.length + 1),
        current: false,
        remote,
        oid,
      });
    }
  }
  return branches;
}

/** Splits `git remote` output into remote names. */
export function parseRemotes(stdout: string): string[] {
  return stdout
    .split("\n")
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
}
