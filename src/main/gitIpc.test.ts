import { describe, it, expect, vi } from "vitest";
import type { GitRepository } from "@core/interfaces/GitRepository";
import { AppError } from "@core/interfaces/types";
import { GIT_CHANNELS, registerGitHandlers, toLogOptions } from "./gitIpc";

// ---------------------------------------------------------------------------
// toLogOptions
// ---------------------------------------------------------------------------

describe("toLogOptions", () => {
  it("treats missing options as no options", () => {
    expect(toLogOptions(undefined)).toEqual({});
    expect(toLogOptions(null)).toEqual({});
  });

  it("keeps valid fields and drops unknown ones", () => {
    expect(
      toLogOptions({ all: true, ref: "main", limit: 5, skip: 0, extra: 1 }),
    ).toEqual({ all: true, ref: "main", limit: 5, skip: 0 });
  });

  it("rejects wrong types", () => {
    expect(toLogOptions("all")).toBeNull();
    expect(toLogOptions([])).toBeNull();
    expect(toLogOptions({ all: "yes" })).toBeNull();
    expect(toLogOptions({ ref: 3 })).toBeNull();
    expect(toLogOptions({ ref: "" })).toBeNull();
    expect(toLogOptions({ limit: "5" })).toBeNull();
    expect(toLogOptions({ skip: true })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// registerGitHandlers
// ---------------------------------------------------------------------------

type Handler = (event: unknown, ...args: unknown[]) => Promise<unknown>;

function setup() {
  const handlers = new Map<string, Handler>();
  const ipcMain = {
    handle: vi.fn((channel: string, handler: Handler) => {
      handlers.set(channel, handler);
    }),
  };
  const gitRepo = {
    log: vi.fn(async () => ({ ok: true, value: [] })),
    branches: vi.fn(async () => ({ ok: true, value: [] })),
  } as unknown as GitRepository;

  registerGitHandlers(ipcMain as never, gitRepo);
  const call = (channel: string, ...args: unknown[]) => {
    const handler = handlers.get(channel);
    if (handler === undefined) throw new Error(`no handler for ${channel}`);
    return handler({}, ...args);
  };
  return { gitRepo, call };
}

const invalid = { ok: false, error: AppError.GitOperationFailed };

describe("registerGitHandlers", () => {
  it("passes validated log calls to the repository", async () => {
    const { gitRepo, call } = setup();
    await call(GIT_CHANNELS.log, "/repo", { all: true });
    expect(gitRepo.log).toHaveBeenCalledWith("/repo", { all: true });
  });

  it("rejects log calls with a bad path or options", async () => {
    const { gitRepo, call } = setup();
    expect(await call(GIT_CHANNELS.log, 42, {})).toEqual(invalid);
    expect(await call(GIT_CHANNELS.log, "", {})).toEqual(invalid);
    expect(await call(GIT_CHANNELS.log, "/repo", { limit: "x" })).toEqual(
      invalid,
    );
    expect(gitRepo.log).not.toHaveBeenCalled();
  });

  it("passes branches calls to the repository", async () => {
    const { gitRepo, call } = setup();
    await call(GIT_CHANNELS.branches, "/repo");
    expect(gitRepo.branches).toHaveBeenCalledWith("/repo");
  });

  it("rejects branches calls with a bad path", async () => {
    const { gitRepo, call } = setup();
    expect(await call(GIT_CHANNELS.branches, undefined)).toEqual(invalid);
    expect(gitRepo.branches).not.toHaveBeenCalled();
  });
});
