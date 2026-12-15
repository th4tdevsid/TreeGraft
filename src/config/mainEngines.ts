// Engines for the Electron main process (Node). The renderer's engines are in
// engines.ts. These two files are the only places that import adapters.
import type { GitRepository } from "@core/interfaces/GitRepository";
import { GitCliRepo } from "@core/adapters/js/GitCliRepo";

export const gitRepo: GitRepository = new GitCliRepo();
