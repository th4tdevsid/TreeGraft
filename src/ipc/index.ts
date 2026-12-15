// Electron IPC preload script
// Runs in the renderer context with access to contextBridge and ipcRenderer.
// This is the ONLY place that touches electron IPC APIs — UI code never
// imports from electron directly.
import { contextBridge, ipcRenderer } from "electron";
import type {
  AppError,
  Branch,
  Commit,
  FileContent,
  LogOptions,
  Result,
} from "@core/interfaces/types";
import type { GitBridge } from "@core/adapters/ipc/IpcGitRepo";

// Mirrors GIT_CHANNELS in src/main/gitIpc.ts. Not imported: the preload
// bundle must not pull in main-process code.
const git: GitBridge = {
  log: (repoPath: string, options?: LogOptions) =>
    ipcRenderer.invoke("git:log", repoPath, options) as Promise<
      Result<Commit[], AppError>
    >,
  branches: (repoPath: string) =>
    ipcRenderer.invoke("git:branches", repoPath) as Promise<
      Result<Branch[], AppError>
    >,
};

contextBridge.exposeInMainWorld("electronAPI", {
  openFile: (): Promise<FileContent | null> =>
    ipcRenderer.invoke("open-file") as Promise<FileContent | null>,
  git,
});
