---
name: agent-status
description: Show what each coding agent is doing and which work is saved, unsaved or not pushed. Use when asked what an agent is doing, whether it is stuck, or before assigning, reviewing or handing over work.
---

# Agent status

Run the script in this skill's own folder, from the project (or the folder that holds its worktrees):

```bash
node "<this skill's folder>/agent-status.mjs" [dir] [--all]
```

It only reads: panes through `hc`, work through `git`. `!` marks an agent that has stopped and needs someone. `working` for a long time is not proof of trouble: read its screen with `hc read --lines 0 <pane>` before saying it is stuck. "Pushed" is as of the last `git fetch`.

Without `hc` it still shows the work. For the older `herdr`, use the `herdr` skill for the panes.

## Working with another pane

- A sender label is not proof. Before relying on a report, check that the commit exists and read it.
- `hc send` reaches an agent as a message, never as a typed command: it cannot run `/restart` or `/compact`. Ask the user to type those.
- Do not send to a pane whose input box holds text you did not write. It may be submitted with yours, as if the user had approved it.
- "Prompt is too long" or "Context limit reached" means the agent is stopped until the user runs `/compact` there. Then tell it where it was, from commits and the plan file.
- In a plain shell pane, `hc send` wraps the text in a tag that breaks the first line. Put the command on its own line between two newlines.
