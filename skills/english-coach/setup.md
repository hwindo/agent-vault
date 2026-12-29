# Set up English coach

Done when the config file exists, a read from the store works, and the user has answered about step 5.

1. **Ask** the user, in one message:
   - Where to keep lessons: **Notion** or **Obsidian**.
   - Their first language (optional; it helps explain mistakes).
   - Notion: an existing lessons database to reuse, or create a private one.
   - Obsidian: the vault's path, and the folder for lessons (default `English Lessons`).
2. **Check access.**
   - Notion: this agent needs Notion tools. If it has none, give the user the command for their agent, then stop until they have signed in:
     - Claude Code: `claude mcp add --scope user --transport http notion https://mcp.notion.com/mcp`, then `/mcp` to sign in
     - Codex: `codex mcp add notion --url https://mcp.notion.com/mcp`
   - Obsidian: the vault path must exist. No plugin or running app is needed; notes are plain files.
3. **Create the store** as described in [stores.md](stores.md). Reuse what is already there; never overwrite it.
4. **Save the choice** in `~/.config/english-coach/config.json`, then read the store once to prove it works. Every agent on this computer shares this file.

   ```json
   { "store": "notion", "database": "<database URL>", "dataSource": "collection://<id>", "firstLanguage": "Spanish" }
   ```

   ```json
   { "store": "obsidian", "folder": "/absolute/path/to/vault/English Lessons", "firstLanguage": "Spanish" }
   ```

5. **Turn on coaching.** Without a standing instruction, agents only coach when asked. Offer to add this to the user's global instructions (`~/.claude/CLAUDE.md` for Claude Code, `~/.codex/AGENTS.md` for Codex), and add it only if they agree. If one file imports or links to the other, add it once.

   ```markdown
   ## English coaching

   I'm improving my English. When a prompt I typed has a lesson worth learning (grammar, a clearer structure, or the term professionals use for the work), or is clean and about ten words or longer, use the `english-coach` skill: it logs the lesson or win and ends the reply with a short correction or praise. Most replies have none. Only the agent talking to me does this, not subagents.
   ```

To switch stores later, run setup again and offer to copy the existing lessons across.
