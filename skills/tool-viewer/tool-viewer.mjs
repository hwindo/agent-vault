#!/usr/bin/env node
// tool-viewer.mjs [dir]. Read-only: lists the marked tools of a repo and its worktrees.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const MARKER = '^[[:space:]]*(#|//)[[:space:]]*@tool[[:space:]]'

function worktrees(dir) {
  return git(dir, 'worktree', 'list', '--porcelain').stdout.trim().split('\n\n').map(block => ({
    path: block.match(/^worktree (.*)$/m)[1],
    branch: block.match(/^branch refs\/heads\/(.*)$/m)?.[1] ?? 'a detached checkout',
    skip: /^(bare|prunable)/m.test(block),
  })).filter(tree => !tree.skip)
}

function markers(tree) {
  const { status, stdout, stderr } = git(tree.path, 'grep', '-nIz', '--untracked', '--no-color', '-E', MARKER, '--', ':!*.md')
  if (status > 1) return [{ problem: `could not search ${tree.path}: ${stderr.trim()}` }]
  return stdout.split('\n').filter(Boolean).map(row => {
    const [file, line, text] = row.split('\0')
    const [command, purpose, replaces] = text.replace(/^.*?@tool\s+/, '').split(' | ').map(part => part.trim())
    if (!command || !purpose || !/^replaces:\s*\S/i.test(replaces ?? '')) return { problem: `incomplete marker: ${file}:${line} (${tree.branch})` }
    return { command, purpose, replaces: replaces.replace(/^replaces:\s*/i, '') }
  })
}

function show(top) {
  const trees = worktrees(top).sort((a, b) => (b.path === top) - (a.path === top))
  const tools = new Map(), problems = new Set()
  for (const tree of trees) {
    for (const { problem, ...tool } of markers(tree)) {
      if (problem) problems.add(problem)
      else if (!tools.has(tool.command)) tools.set(tool.command, { ...tool, tree })
    }
  }
  const name = basename(trees[0]?.path ?? top)
  console.log(tools.size ? `${name}: ${tools.size} tool${tools.size > 1 ? 's' : ''}` : `${name}: no marked tools`)
  for (const { command, purpose, replaces, tree } of tools.values()) {
    console.log(`\n  ${command}\n      ${purpose}\n      replaces: ${replaces}`)
    if (tree.path !== top) console.log(`      not marked on this branch, see ${tree.branch} in ${tree.path}`)
  }
  for (const problem of problems) console.log(`\n  ! ${problem}`)
  console.log()
}

const dir = resolve(process.argv[2] ?? '.')
const toplevel = path => git(path, 'rev-parse', '--show-toplevel').stdout?.trim()
let repos = [toplevel(dir)].filter(Boolean)
if (!repos.length) {
  let folders = []
  try { folders = readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()) } catch {}
  // The main worktree comes first, so linked worktrees collapse into their repo.
  repos = [...new Set(folders.map(entry => join(dir, entry.name)).filter(toplevel).map(path => worktrees(path)[0]?.path))].filter(Boolean)
}
if (!repos.length) {
  console.error(`No git repository in ${dir} or directly inside it.`)
  process.exit(2)
}
repos.forEach(show)
