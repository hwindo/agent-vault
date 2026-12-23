# Tool viewer

Status: Approved by Windo 2026-12-23. Base `a864f90`, branch `feat/tool-viewer`.

## Question
How do Windo and the agents see which deterministic tools a repo already has, so nobody rebuilds a test server or a check from scratch?

## Approaches
- **A command that prints a list (chosen).** Works in Claude Code and Codex, and agents can read it. Not interactive.
- Live side panel: always visible, but Claude Code only.
- Full-screen TUI: search and run, but more to build and hard for agents to use.

A tool is listed only when marked. Listing every script is noise: Storio alone has dozens, including finished one-off refactors. The marker sits in the tool's own file, so it moves and dies with the tool.

## Design
- Marker, one comment line in any tracked or new file except Markdown:
  `# @tool <command> | <what it does> | Replaces: <manual work>` (`//` also works).
- `skills/tool-viewer/tool-viewer.mjs [dir]`: read-only, Node built-ins only. Searches every worktree of the repo, merges by command, and says where a tool lives when the current worktree lacks it.
- In a folder that is not a repo, it lists each repo directly inside it.
- A marker with a missing part is reported, not dropped.
- Not included: running tools, usage or token counts, branches with no worktree.

## Steps
1. Script and test. Acceptance: `node --test tests/*.test.mjs` passes, and fails when the worktree search is removed.
2. Skill, Claude manifest and README entries. Acceptance: it runs in Claude Code and in Codex.
3. Mark `verify`, `preflight`, `mutate` and `apk-report` on `reis-cities` `feat/pilot-tools`. Acceptance: all four are listed from another worktree.
4. Shared rule: check the viewer first, mark every new tool.

## Result
- Steps 1 to 4 done. Markers are in `reis-cities` on `feat/pilot-tools`, local.
- Tests: 6 pass. Five mutations, each caught.
- `/tool-viewer` ran in Claude Code 2.1.356 from another REIS worktree and listed all four tools.
- Codex 0.179.0 discovers the skill, but the run stopped on the account's usage limit, so its output and how it opens interactively are unchecked.
- Not independently reviewed. No version bump or release.

## Review
- Codex, 2026-12-23, at `1f7eab8`: changes needed. Five bugs (pipes in a command, newlines in file names, newlines in worktree paths, submodules, an empty marker) and three surviving mutations (workspace deduplication, binary files, deleted worktrees). All addressed in the next commit, with a test for each.
- Codex 0.179.0 also ran the skill and printed the right list.
- Codex, second pass at `9fc310a`: earlier bugs confirmed fixed. Two new bugs (Windows line endings, a blank description) and two surviving mutations (binary files, newline in a reported file name). All addressed in the next commit, with tests.
