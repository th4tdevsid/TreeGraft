// Integration tests: run GitCliRepo against real repositories in a temp dir,
// using dugite's bundled git.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import { exec } from "dugite";
import { AppError } from "@core/interfaces/types";
import { GitCliRepo } from "./GitCliRepo";

const repo = new GitCliRepo();

let root = "";
let main = ""; // main ← merge of feature; dev branches off main
let clone = ""; // clone of `main` with origin/* branches
let empty = ""; // git init, no commits
let plain = ""; // not a repository

const savedEnv = { ...process.env };

async function git(cwd: string, args: string[]): Promise<string> {
  const result = await exec(args, cwd);
  if (result.exitCode !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

let clock = 1700000000;
async function commit(cwd: string, message: string): Promise<string> {
  clock += 60;
  const date = `${clock} +0000`;
  process.env["GIT_AUTHOR_DATE"] = date;
  process.env["GIT_COMMITTER_DATE"] = date;
  await git(cwd, ["commit", "--allow-empty", "-q", "-m", message]);
  return git(cwd, ["rev-parse", "HEAD"]);
}

const oids: Record<string, string> = {};

beforeAll(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "treegraft-git-"));

  // Keep the developer's own git config out of the tests.
  const emptyConfig = path.join(root, "gitconfig");
  await fs.writeFile(emptyConfig, "");
  process.env["GIT_CONFIG_GLOBAL"] = emptyConfig;
  process.env["GIT_CONFIG_NOSYSTEM"] = "1";
  process.env["GIT_AUTHOR_NAME"] = "Ada";
  process.env["GIT_AUTHOR_EMAIL"] = "ada@example.com";
  process.env["GIT_COMMITTER_NAME"] = "Bob";
  process.env["GIT_COMMITTER_EMAIL"] = "bob@example.com";

  main = path.join(root, "main");
  await fs.mkdir(main);
  await git(main, ["init", "-q", "-b", "main"]);
  oids["root"] = await commit(main, "root");
  await git(main, ["checkout", "-q", "-b", "feature"]);
  oids["feat"] = await commit(main, "feature work\n\nwith a body");
  await git(main, ["checkout", "-q", "main"]);
  oids["side"] = await commit(main, "main work");
  process.env["GIT_AUTHOR_DATE"] = `${(clock += 60)} +0000`;
  process.env["GIT_COMMITTER_DATE"] = `${clock} +0000`;
  await git(main, ["merge", "-q", "--no-ff", "-m", "merge feature", "feature"]);
  oids["merge"] = await git(main, ["rev-parse", "HEAD"]);
  await git(main, ["branch", "dev"]);
  await git(main, ["checkout", "-q", "dev"]);
  oids["dev"] = await commit(main, "dev only");
  await git(main, ["checkout", "-q", "main"]);

  clone = path.join(root, "clone");
  await git(root, ["clone", "-q", main, clone]);

  empty = path.join(root, "empty");
  await fs.mkdir(empty);
  await git(empty, ["init", "-q", "-b", "main"]);

  plain = path.join(root, "plain");
  await fs.mkdir(plain);
});

afterAll(async () => {
  process.env = savedEnv;
  if (root !== "") await fs.rm(root, { recursive: true, force: true });
});

// ---------------------------------------------------------------------------
// log
// ---------------------------------------------------------------------------

describe("GitCliRepo.log", () => {
  it("returns HEAD history newest first with parents", async () => {
    const result = await repo.log(main);
    if (!result.ok) throw new Error(result.error);

    expect(result.value.map((c) => c.message)).toEqual([
      "merge feature",
      "main work",
      "feature work\n\nwith a body",
      "root",
    ]);
    const merge = result.value[0];
    expect(merge?.parents).toEqual([oids["side"], oids["feat"]]);
    expect(result.value[3]?.parents).toEqual([]);
    expect(merge?.author.name).toBe("Ada");
    expect(merge?.committer.email).toBe("bob@example.com");
    expect(merge?.author.timestamp).toBe(clock - 60);
  });

  it("includes every branch with all: true", async () => {
    const result = await repo.log(main, { all: true });
    if (!result.ok) throw new Error(result.error);
    expect(result.value.map((c) => c.oid)).toContain(oids["dev"]);
    expect(result.value).toHaveLength(5);
  });

  it("starts from a given ref", async () => {
    const result = await repo.log(main, { ref: "feature" });
    if (!result.ok) throw new Error(result.error);
    expect(result.value.map((c) => c.oid)).toEqual([
      oids["feat"],
      oids["root"],
    ]);
  });

  it("pages with limit and skip", async () => {
    const page = await repo.log(main, { all: true, limit: 2, skip: 1 });
    const full = await repo.log(main, { all: true });
    if (!page.ok || !full.ok) throw new Error("log failed");
    expect(page.value.map((c) => c.oid)).toEqual(
      full.value.slice(1, 3).map((c) => c.oid),
    );
  });

  it("treats a ref that looks like a flag as a ref, not an option", async () => {
    const result = await repo.log(main, { ref: "--all" });
    expect(result).toEqual({ ok: false, error: AppError.GitOperationFailed });
  });

  it("rejects negative or fractional paging values", async () => {
    expect(await repo.log(main, { limit: -1 })).toEqual({
      ok: false,
      error: AppError.GitOperationFailed,
    });
    expect(await repo.log(main, { skip: 1.5 })).toEqual({
      ok: false,
      error: AppError.GitOperationFailed,
    });
  });

  it("returns an empty list for a repository with no commits", async () => {
    expect(await repo.log(empty)).toEqual({ ok: true, value: [] });
    expect(await repo.log(empty, { all: true })).toEqual({
      ok: true,
      value: [],
    });
  });

  it("reports InvalidRepository for a folder that is not a repo", async () => {
    expect(await repo.log(plain)).toEqual({
      ok: false,
      error: AppError.InvalidRepository,
    });
  });

  it("reports FileNotFound for a missing folder", async () => {
    expect(await repo.log(path.join(root, "missing"))).toEqual({
      ok: false,
      error: AppError.FileNotFound,
    });
  });
});

// ---------------------------------------------------------------------------
// branches
// ---------------------------------------------------------------------------

describe("GitCliRepo.branches", () => {
  it("lists local branches with their commits and the current one", async () => {
    const result = await repo.branches(main);
    if (!result.ok) throw new Error(result.error);
    expect(result.value).toEqual([
      { name: "dev", current: false, remote: null, oid: oids["dev"] },
      { name: "feature", current: false, remote: null, oid: oids["feat"] },
      { name: "main", current: true, remote: null, oid: oids["merge"] },
    ]);
  });

  it("lists remote-tracking branches and skips origin/HEAD", async () => {
    const result = await repo.branches(clone);
    if (!result.ok) throw new Error(result.error);
    const remote = result.value.filter((b) => b.remote !== null);
    expect(remote).toEqual([
      { name: "dev", current: false, remote: "origin", oid: oids["dev"] },
      { name: "feature", current: false, remote: "origin", oid: oids["feat"] },
      { name: "main", current: false, remote: "origin", oid: oids["merge"] },
    ]);
    expect(result.value.find((b) => b.current)?.name).toBe("main");
  });

  it("returns an empty list for a repository with no commits", async () => {
    expect(await repo.branches(empty)).toEqual({ ok: true, value: [] });
  });

  it("reports InvalidRepository for a folder that is not a repo", async () => {
    expect(await repo.branches(plain)).toEqual({
      ok: false,
      error: AppError.InvalidRepository,
    });
  });
});
