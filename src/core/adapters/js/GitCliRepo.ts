// GitRepository backed by the real git CLI. dugite ships its own git binary,
// so users don't need git installed. Node-only: runs in the main process and
// reaches the renderer through IPC (see src/main/gitIpc.ts).
import fs from "fs/promises";
import { exec } from "dugite";
import type { GitRepository } from "@core/interfaces/GitRepository";
import {
  AppError,
  type Branch,
  type Commit,
  type FileDiff,
  type FileStatus,
  type LogOptions,
  type Result,
} from "@core/interfaces/types";
import {
  BRANCH_FORMAT,
  LOG_FORMAT,
  parseBranches,
  parseLog,
  parseRemotes,
} from "./gitCliParse";

// Untranslated git messages, so error classification is locale independent.
const GIT_ENV = { LC_ALL: "C" };

// Overrides user config that would change the output we parse.
const CONFIG_OVERRIDES = [
  "-c",
  "log.showSignature=false",
  "-c",
  "i18n.logOutputEncoding=UTF-8",
];

type GitRun = { ok: true; stdout: string } | { ok: false; error: AppError };

function ok<T>(value: T): Result<T, AppError> {
  return { ok: true, value };
}

function fail<T>(error: AppError): Result<T, AppError> {
  return { ok: false, error };
}

function isCount(value: number | undefined): boolean {
  return value === undefined || (Number.isInteger(value) && value >= 0);
}

function classify(stderr: string): AppError {
  return /not a git repository/i.test(stderr)
    ? AppError.InvalidRepository
    : AppError.GitOperationFailed;
}

async function isDirectory(repoPath: string): Promise<boolean> {
  try {
    return (await fs.stat(repoPath)).isDirectory();
  } catch {
    return false;
  }
}

async function runGit(repoPath: string, args: string[]): Promise<GitRun> {
  if (!(await isDirectory(repoPath))) {
    return { ok: false, error: AppError.FileNotFound };
  }
  try {
    const result = await exec([...CONFIG_OVERRIDES, ...args], repoPath, {
      env: GIT_ENV,
    });
    if (result.exitCode !== 0) {
      if (/does not have any commits yet/i.test(result.stderr)) {
        return { ok: true, stdout: "" };
      }
      return { ok: false, error: classify(result.stderr) };
    }
    return { ok: true, stdout: result.stdout };
  } catch {
    return { ok: false, error: AppError.GitOperationFailed };
  }
}

export class GitCliRepo implements GitRepository {
  async log(
    repoPath: string,
    options: LogOptions = {},
  ): Promise<Result<Commit[], AppError>> {
    if (!isCount(options.limit) || !isCount(options.skip)) {
      return fail(AppError.GitOperationFailed);
    }

    const args = ["log", "-z", `--format=${LOG_FORMAT}`, "--date-order"];
    if (options.all === true) args.push("--all");
    if (options.limit !== undefined) args.push(`--max-count=${options.limit}`);
    if (options.skip !== undefined) args.push(`--skip=${options.skip}`);
    // --end-of-options stops a ref like "-x" being read as a flag.
    args.push("--end-of-options");
    if (options.ref !== undefined) args.push(options.ref);
    args.push("--");

    const run = await runGit(repoPath, args);
    if (!run.ok) return fail(run.error);

    const commits = parseLog(run.stdout);
    return commits === null ? fail(AppError.ParseFailed) : ok(commits);
  }

  async branches(repoPath: string): Promise<Result<Branch[], AppError>> {
    const remotes = await runGit(repoPath, ["remote"]);
    if (!remotes.ok) return fail(remotes.error);

    const refs = await runGit(repoPath, [
      "for-each-ref",
      `--format=${BRANCH_FORMAT}`,
      "refs/heads",
      "refs/remotes",
    ]);
    if (!refs.ok) return fail(refs.error);

    return ok(parseBranches(refs.stdout, parseRemotes(remotes.stdout)));
  }

  diff(
    _repoPath: string,
    _from: string,
    _to: string,
  ): Promise<Result<FileDiff[], AppError>> {
    throw new Error("Not implemented");
  }

  stage(_repoPath: string, _paths: string[]): Promise<Result<void, AppError>> {
    throw new Error("Not implemented");
  }

  commit(
    _repoPath: string,
    _message: string,
  ): Promise<Result<string, AppError>> {
    throw new Error("Not implemented");
  }

  checkout(
    _repoPath: string,
    _branch: string,
  ): Promise<Result<void, AppError>> {
    throw new Error("Not implemented");
  }

  status(_repoPath: string): Promise<Result<FileStatus[], AppError>> {
    throw new Error("Not implemented");
  }
}
