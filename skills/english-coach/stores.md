# Lesson stores

One entry is one mistake pattern, not one sentence. Both stores hold the same fields.

| Field | Notion property | Obsidian |
|---|---|---|
| Pattern | `Lesson` (title) | note's file name |
| Kind: Grammar, Work term or Phrasing | `Type` | `type` |
| First example | `I wrote`, `Better` | `wrote`, `better` |
| The rule | `Why` | `why` |
| Count | `Times` | `times` |
| Last seen | `Last seen` | `last_seen` |
| Times they got it right after a mistake | `Wins` | `wins` |
| Last win | `Last win` | `last_win` |
| Later examples | page body | note body |

Write each later example as `- YYYY-MM-DD: "what I wrote" → "better"`, and each win as `- YYYY-MM-DD 👏 "what I wrote"`.

An empty or missing wins field means 0. A store made before wins existed lacks both fields: add them the first time you log a win.

## Notion

Create the database private to the user, titled "English Lessons", with this schema:

```sql
CREATE TABLE ("Lesson" TITLE, "Type" SELECT('Grammar':red, 'Work term':blue, 'Phrasing':green), "I wrote" RICH_TEXT, "Better" RICH_TEXT, "Why" RICH_TEXT, "Times" NUMBER, "Last seen" DATE, "Wins" NUMBER, "Last win" DATE)
```

Add a table view "Most repeated", sorted by `Times`, highest first. Query the `dataSource` from the config to look up lessons.

## Obsidian

Each lesson is one note in the config's `folder`. Name it after the pattern, leaving out characters file names can't hold (`/ \ : * ? " < > | # ^ [ ]`):

```markdown
---
type: Grammar
wrote: "and advice me"
better: "and advise me"
why: "Advice is the thing you give; advise is the action."
times: 1
last_seen: 2026-01-31
---
```

Look up lessons by reading the frontmatter of every note in the folder. On a repeat, change `times` and `last_seen` and append the example; on a win, change `wins` and `last_win` and append the win; leave the rest of the note alone, since the user may have added their own.

At setup, create `Most repeated.base` in the same folder, with the folder's path from the vault root in the filter:

```yaml
filters:
  and:
    - file.inFolder("English Lessons")
    - 'file.ext == "md"'
views:
  - type: table
    name: Most repeated
    groupBy:
      property: note.times
      direction: DESC
    order:
      - file.name
      - note.wrote
      - note.better
      - note.why
      - note.type
      - note.last_seen
      - note.wins
```
