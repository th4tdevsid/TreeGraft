import type { DiffEngine } from "@core/interfaces/DiffEngine";
import type { GitRepository } from "@core/interfaces/GitRepository";
import type { MergeEngine } from "@core/interfaces/MergeEngine";
import type { StructuralParser } from "@core/interfaces/StructuralParser";
import { IpcGitRepo } from "@core/adapters/ipc/IpcGitRepo";
import { JsDiffEngine } from "@core/adapters/js/JsDiffEngine";
import { JsMergeEngine } from "@core/adapters/js/JsMergeEngine";
import { TreeSitterParser } from "@core/adapters/js/TreeSitterParser";

export const diffEngine: DiffEngine = new JsDiffEngine();
// Git runs in the main process (see mainEngines.ts); the renderer reaches it
// over IPC.
export const gitRepo: GitRepository = new IpcGitRepo(window.electronAPI.git);
export const mergeEngine: MergeEngine = new JsMergeEngine();
export const parser: StructuralParser = new TreeSitterParser();
