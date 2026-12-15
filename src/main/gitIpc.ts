// IPC handlers that expose GitRepository to the renderer. Arguments arrive
// from the renderer, so they are validated before reaching git.
import type { IpcMain } from "electron";
import type { GitRepository } from "@core/interfaces/GitRepository";
import {
  AppError,
  type Branch,
  type Commit,
  type LogOptions,
  type Result,
} from "@core/interfaces/types";

export const GIT_CHANNELS = {
  log: "git:log",
  branches: "git:branches",
} as const;

const invalid = { ok: false, error: AppError.GitOperationFailed } as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates LogOptions received over IPC. Null if the shape is wrong. */
export function toLogOptions(value: unknown): LogOptions | null {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) return null;

  const { all, ref, limit, skip } = value;
  const options: LogOptions = {};

  if (all !== undefined) {
    if (typeof all !== "boolean") return null;
    options.all = all;
  }
  if (ref !== undefined) {
    if (typeof ref !== "string" || ref.length === 0) return null;
    options.ref = ref;
  }
  if (limit !== undefined) {
    if (typeof limit !== "number") return null;
    options.limit = limit;
  }
  if (skip !== undefined) {
    if (typeof skip !== "number") return null;
    options.skip = skip;
  }
  return options;
}

function isRepoPath(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function registerGitHandlers(
  ipcMain: Pick<IpcMain, "handle">,
  gitRepo: GitRepository,
): void {
  ipcMain.handle(
    GIT_CHANNELS.log,
    async (
      _event,
      repoPath: unknown,
      options: unknown,
    ): Promise<Result<Commit[], AppError>> => {
      const parsed = toLogOptions(options);
      if (!isRepoPath(repoPath) || parsed === null) return invalid;
      return gitRepo.log(repoPath, parsed);
    },
  );

  ipcMain.handle(
    GIT_CHANNELS.branches,
    async (_event, repoPath: unknown): Promise<Result<Branch[], AppError>> => {
      if (!isRepoPath(repoPath)) return invalid;
      return gitRepo.branches(repoPath);
    },
  );
}
