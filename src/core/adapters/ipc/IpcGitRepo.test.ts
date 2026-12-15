import { describe, it, expect, vi } from "vitest";
import { AppError, type Commit } from "@core/interfaces/types";
import { IpcGitRepo, type GitBridge } from "./IpcGitRepo";

function makeBridge(): GitBridge {
  return {
    log: vi.fn(async () => ({ ok: true, value: [] as Commit[] }) as const),
    branches: vi.fn(
      async () => ({ ok: false, error: AppError.InvalidRepository }) as const,
    ),
  };
}

describe("IpcGitRepo", () => {
  it("forwards log with its options to the bridge", async () => {
    const bridge = makeBridge();
    const repo = new IpcGitRepo(bridge);

    const result = await repo.log("/repo", { all: true, limit: 10 });

    expect(bridge.log).toHaveBeenCalledWith("/repo", { all: true, limit: 10 });
    expect(result).toEqual({ ok: true, value: [] });
  });

  it("forwards branches and passes errors through", async () => {
    const bridge = makeBridge();
    const repo = new IpcGitRepo(bridge);

    const result = await repo.branches("/repo");

    expect(bridge.branches).toHaveBeenCalledWith("/repo");
    expect(result).toEqual({
      ok: false,
      error: AppError.InvalidRepository,
    });
  });
});
