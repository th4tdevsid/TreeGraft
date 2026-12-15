// GitRepository for the renderer. Git runs in the main process (GitCliRepo);
// this adapter forwards calls over the preload bridge (window.electronAPI.git).
import type { GitRepository } from "@core/interfaces/GitRepository";
import type {
  AppError,
  Branch,
  Commit,
  FileDiff,
  FileStatus,
  LogOptions,
  Result,
} from "@core/interfaces/types";

/** The git operations the preload script exposes to the renderer. */
export type GitBridge = Pick<GitRepository, "log" | "branches">;

export class IpcGitRepo implements GitRepository {
  constructor(private readonly bridge: GitBridge) {}

  log(
    repoPath: string,
    options?: LogOptions,
  ): Promise<Result<Commit[], AppError>> {
    return this.bridge.log(repoPath, options);
  }

  branches(repoPath: string): Promise<Result<Branch[], AppError>> {
    return this.bridge.branches(repoPath);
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
