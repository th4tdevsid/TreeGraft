import { describe, it, expect } from "vitest";
import { parseBranches, parseLog, parseRemotes } from "./gitCliParse";

function logRecord(fields: {
  oid: string;
  parents?: string;
  message?: string;
  at?: string;
}): string {
  return [
    fields.oid,
    fields.parents ?? "",
    "Ada",
    "ada@example.com",
    fields.at ?? "1700000000",
    "Bob",
    "bob@example.com",
    "1700000100",
    fields.message ?? "subject\n",
  ].join("\0");
}

// ---------------------------------------------------------------------------
// parseLog
// ---------------------------------------------------------------------------

describe("parseLog", () => {
  it("returns an empty list for empty output", () => {
    expect(parseLog("")).toEqual([]);
  });

  it("parses one root commit", () => {
    const commits = parseLog(logRecord({ oid: "a1" }));
    expect(commits).toEqual([
      {
        oid: "a1",
        message: "subject",
        author: {
          name: "Ada",
          email: "ada@example.com",
          timestamp: 1700000000,
        },
        committer: {
          name: "Bob",
          email: "bob@example.com",
          timestamp: 1700000100,
        },
        parents: [],
      },
    ]);
  });

  it("parses several commits, with or without a trailing NUL", () => {
    const body = [
      logRecord({ oid: "c3", parents: "b2 x9" }),
      logRecord({ oid: "b2", parents: "a1" }),
      logRecord({ oid: "a1" }),
    ].join("\0");

    for (const stdout of [body, `${body}\0`]) {
      const commits = parseLog(stdout);
      expect(commits?.map((c) => c.oid)).toEqual(["c3", "b2", "a1"]);
      expect(commits?.[0]?.parents).toEqual(["b2", "x9"]);
      expect(commits?.[2]?.parents).toEqual([]);
    }
  });

  it("keeps multi-line messages and trims trailing newlines", () => {
    const commits = parseLog(
      logRecord({ oid: "a1", message: "subject\n\nbody line\n\n" }),
    );
    expect(commits?.[0]?.message).toBe("subject\n\nbody line");
  });

  it("returns null when the field count is wrong", () => {
    expect(parseLog("a1\0\0Ada")).toBeNull();
  });

  it("returns null when a timestamp is not a number", () => {
    expect(parseLog(logRecord({ oid: "a1", at: "soon" }))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// parseBranches
// ---------------------------------------------------------------------------

function ref(refname: string, oid: string, head = "", symref = ""): string {
  return [refname, oid, head, symref].join("\0");
}

describe("parseBranches", () => {
  it("returns an empty list for empty output", () => {
    expect(parseBranches("", [])).toEqual([]);
  });

  it("parses local branches and marks the current one", () => {
    const stdout = [
      ref("refs/heads/dev", "d1"),
      ref("refs/heads/main", "m1", "*"),
      ref("refs/heads/feat/x", "f1"),
    ].join("\n");

    expect(parseBranches(`${stdout}\n`, [])).toEqual([
      { name: "dev", current: false, remote: null, oid: "d1" },
      { name: "main", current: true, remote: null, oid: "m1" },
      { name: "feat/x", current: false, remote: null, oid: "f1" },
    ]);
  });

  it("splits remote-tracking branches into remote and name", () => {
    const stdout = ref("refs/remotes/origin/feat/x", "f1");
    expect(parseBranches(stdout, ["origin"])).toEqual([
      { name: "feat/x", current: false, remote: "origin", oid: "f1" },
    ]);
  });

  it("matches remotes whose names contain a slash", () => {
    const stdout = ref("refs/remotes/team/a/main", "m1");
    expect(parseBranches(stdout, ["team", "team/a"])).toEqual([
      { name: "main", current: false, remote: "team/a", oid: "m1" },
    ]);
  });

  it("falls back to the first path segment for unknown remotes", () => {
    const stdout = ref("refs/remotes/gone/main", "m1");
    expect(parseBranches(stdout, [])).toEqual([
      { name: "main", current: false, remote: "gone", oid: "m1" },
    ]);
  });

  it("skips symbolic refs such as origin/HEAD", () => {
    const stdout = [
      ref("refs/remotes/origin/HEAD", "m1", "", "refs/remotes/origin/main"),
      ref("refs/remotes/origin/main", "m1"),
    ].join("\n");
    expect(parseBranches(stdout, ["origin"])).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// parseRemotes
// ---------------------------------------------------------------------------

describe("parseRemotes", () => {
  it("splits lines and drops blanks", () => {
    expect(parseRemotes("origin\nupstream\n\n")).toEqual([
      "origin",
      "upstream",
    ]);
  });
});
