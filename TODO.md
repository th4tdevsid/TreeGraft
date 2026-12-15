# TreeGraft — TODO

Tracks v1 progress. Build order follows CONTEXT.md → "v1 scope".
Update the colour as items land on `dev`. Add the PR number next to each
item.

| Colour | Meaning |
|---|---|
| 🟥 | To do — planned work (CONTEXT.md / ROADMAP.md / features.md) |
| 🟨 | Suggested by Claude — agreed or proposed, not implemented yet |
| 🟩 | Done |

IDs are stable — never renumber. New items take the next free number in
their section; removed items leave a gap.

| Prefix | Section |
|---|---|
| `N` | Now — current feature, step by step |
| `F` | v1 features (`F2.3` = sub-item 3 of feature 2) |
| `C` | Cross-cutting |
| `L` | Loose ends |
| `R` | Later roadmap (not v1) |

---

## Now

- 🟥 **N0** — #2 Commit log + branch graph (DAG) — branch `feat/commit-log`
  _(in progress)_
  - 🟩 **N1** — Decide how git reaches the renderer
    - Decision: replace isomorphic-git with the git CLI via `dugite`
      (bundled git binary — users install nothing; full SSH, rebase,
      hooks, LFS, gitconfig support)
    - Git runs in the main process; the renderer reaches it over IPC
    - Stay on Electron (Tauri rejected: no Rust in v1, webview
      differences across OSes would hurt the diff viewer)
  - 🟩 **N2** — Agree interface changes for the commit graph
    - Approved: `log(repoPath, options?: LogOptions)` with
      `{ all?, ref?, limit?, skip? }` — optional, so existing calls still
      work
    - Approved: add `oid: string` to `Branch` (the commit it points at)
    - Deferred: tags — add a `tags()` method with F4
    - Split out: carrying git's error text in errors → L11
    - Code changes land with N3
  - 🟩 **N3** — Add `dugite`; implement `GitCliRepo` adapter (`log()`,
    `branches()`) in `src/core/adapters/js/`, wire it in `engines.ts`, and
    expose it to the renderer through IPC
    - `GitCliRepo` (main process) + `IpcGitRepo` (renderer, forwards over
      `git:log` / `git:branches`); IPC arguments validated in
      `src/main/gitIpc.ts`
    - Adapters are chosen in two files now: `engines.ts` (renderer) and
      `mainEngines.ts` (main) — see L9
    - Tests run against real temp repos; not yet exercised in the running
      app (needs N4)
  - 🟥 **N4** — Open repository flow (folder dialog IPC, repo path in app
    state)
  - 🟥 **N5** — Lane assignment algorithm (pure function) + Vitest tests
  - 🟥 **N6** — `CommitLog` / `BranchGraph` components in
    `src/ui/components/git/`
  - 🟨 **N7** — Virtualised rows for large histories
  - 🟥 **N8** — Switch between commit log and diff viewer in `App.tsx`

---

## v1 build order

- 🟩 **F1** — File diff viewer — side by side, syntax highlighting,
  F7/Shift+F7
  - 🟩 **F1.1** — Scaffold (prompt 01)
  - 🟩 **F1.2** — JsDiffEngine, TreeSitterParser, DiffViewer, open-file IPC
    (prompt 02)
  - 🟩 **F1.3** — Wasm path fix + intra-line char diff (prompt 03)
  - 🟩 **F1.4** — Hunk count + long-line horizontal scroll fix (prompt 04)
- 🟥 **F2** — Commit log + branch graph (DAG) — see N0–N8 _(in progress)_
- 🟥 **F3** — File status and staging with hunk-level control
- 🟥 **F4** — Branch management — create, rename, delete, checkout
  - 🟨 **F4.1** — Add `tags()` to `GitRepository` and show tags in the
    graph (deferred from N2)
- 🟥 **F5** — Committing with message editor and amend support
- 🟥 **F6** — Remote operations — fetch, pull, push
- 🟥 **F7** — Stash management
- 🟥 **F8** — 3-way merge editor — ours / base / theirs, click to accept
  hunks
- 🟥 **F9** — File history and blame
- 🟥 **F10** — Interactive rebase
- 🟥 **F11** — Command palette (Cmd+K)
- 🟥 **F12** — Submodule support

### Cross-cutting

- 🟥 **C1** — Repository open + recent repositories list
- 🟥 **C2** — Dark and light theme verified on every view

---

## Loose ends

- 🟨 **L1** — Remove leftover merge conflict markers in
  `prompts/03-bugfix-syntax-highlighting`
- 🟨 **L2** — Electron version drift: package.json has `^41`, CONTEXT.md
  says 33 — pick one and update the other
- 🟨 **L3** — Move `tree-sitter-*` grammar packages and `tree-sitter-cli`
  to devDependencies
- 🟨 **L4** — De-duplicate `detectLanguage` (in `src/main/index.ts` and
  `TreeSitterParser`)
- 🟨 **L5** — `open-file` IPC returns `null` on error — return a `Result`
  instead
- 🟨 **L6** — Add a logger so production paths don't need `console.*`
- 🟨 **L7** — Add a script for copying grammar `.wasm` files into
  `public/tree-sitter/grammars/` (currently a manual step)
- 🟨 **L8** — Reconcile features.md with CONTEXT.md: the board puts
  structural merge auto-resolve (#10–#15) in v1, CONTEXT.md says v2
- 🟨 **L9** — Update CONTEXT.md for N1–N3: "Git operations" row
  (isomorphic-git → dugite / git CLI), the new `LogOptions` and
  `Branch.oid`, and the rule that adapters are imported only in
  `engines.ts` (renderer) and `mainEngines.ts` (main)
- 🟨 **L10** — Remove `isomorphic-git` dependency and the
  `IsomorphicGitRepo` stub — `GitCliRepo` is in place and nothing uses
  the stub any more
- 🟨 **L11** — Errors lose git's message: `AppError` is only a code, so
  git's stderr (e.g. "not a git repository") never reaches the user.
  Change the `Result` error to carry a message (touches every interface)

---

## Later (not v1)

- 🟥 **R2** — v2: structural merge, entity-level diff, merge preview,
  GitHub PRs
- 🟥 **R3** — v3: semantic PR review, architecture diagrams
- 🟥 **R4** — v4: CLI, MCP server, Rust/WASM core shared with DiffGraft
