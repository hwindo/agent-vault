---
name: tool-viewer
description: List the deterministic tools a repo already has. Use when asked which tools exist, before writing a script, test server, fixture or check, and when adding a tool.
---

# Tool viewer

Run the script in this skill's own folder, from the project you are working in:

```bash
node "<this skill's folder>/tool-viewer.mjs"
```

- **Asked to see the tools:** repeat the full output in a code block in your reply, with nothing left out. Then stop.
- **About to do repeatable work:** if a listed tool covers it, run that tool. If it is marked only on another branch, check whether this branch has it before running it, and name the branch if not.

## Add a tool

Put one comment line near the top of the tool's own file, using `#` or `//`:

```
# @tool <command> | <what it does> | Replaces: <the manual work it saves>
```

Write the command exactly as it is run from the repo root. Separate the parts with ` | `. Mark only tools worth reusing; leave out one-off scripts. Run the viewer again and confirm the tool is listed.
