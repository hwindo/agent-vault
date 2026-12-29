---
name: english-coach
description: Use when the user's instructions turn on English coaching and a prompt they typed has a lesson worth teaching or is clean and about ten words or longer, or when they ask to set up English coaching, or to review or analyse their English or recurring mistakes.
---

# English coach

Correct the user's English in passing, remember each mistake so repeats are noticed, and praise real progress. Lessons live in the user's own Notion or Obsidian, shared by every agent they use.

## Start here

Read `~/.config/english-coach/config.json`.

- **It exists:** use the `store` it names. See [stores.md](stores.md) for how to read and write that store.
- **It is missing:** follow [setup.md](setup.md) first. If the user was asking for something else, finish that work, then offer setup in one line.

## Teach a lesson

1. **Pick** at most three lessons from the user's latest typed prompt, the most useful first. A lesson is a pattern they can reuse: grammar, clearer structure, or the term professionals use for the work. Pasted text and one-off typos are not lessons.
2. **Look up** the stored lessons and match by pattern, not wording: "agent know" and "it work" are the same mistake.
3. **Log** each one:
   - Match: add 1 to the count, set last seen to today, and append the new example.
   - No match: add a lesson with a count of 1.
   - Quote only the phrase, with client, project and personal details removed.
4. **Show** the lessons as the last thing in the reply, one line each:

   ```
   **English:**
   - "advice me" → "**advise** me" (advice = noun, advise = verb)
   - "agent know" → "the agent **knows**" (3rd time: he/she/it takes -s)
   ```

   For a repeat, give the count and a short tip to remember it. If the store can't be reached, still show the lesson and add "not logged".

## Praise a win

A **win** is a prompt that gets a stored pattern right after the user got it wrong at least twice. Check for one on every run, whether or not there is also a lesson to teach.

1. **Find** a stored lesson with a count of 2 or more that the user's own words now get right, with no slip on that pattern anywhere in the same prompt. Skip it if its last win is today. With several, take the one with the highest count.
2. **Log** it: add 1 to wins, set last win to today, and append the win to the examples. Leave the count and last seen alone.
3. **Show** one line, first in the **English:** block, quoting their words and naming what improved:

   ```
   - 👏 "create **a** password": great, you remembered the "a"! You missed it 4 times before.
   ```

Praise only what the store proves. With no win and no lesson, say nothing about English.

## Review lessons

When the user asks how they write or what they keep getting wrong, read all lessons, plus the examples of the five with the highest count, and answer with:

1. **Wins:** patterns with wins, and any that have more wins than mistakes. Leave this out if there are none.
2. **Top mistakes:** pattern, count and last seen, highest first.
3. **Root causes:** group related patterns and explain the rule behind each group in plain English, using the user's own examples. Mention `firstLanguage` from the config only where it explains the pattern.
4. **Trend:** what is recent, and what has not come back for a month. If the lessons cover less than a month, say it is too early.
5. **Focus:** one pattern to work on next, with three sentences to correct.
