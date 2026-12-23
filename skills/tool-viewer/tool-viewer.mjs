#!/usr/bin/env node
// tool-viewer.mjs [dir]. Read-only: lists the marked tools of a repo and its worktrees.
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const git = (cwd, ...args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
const MARKER = '^[[:space:]]*(#|//)[[:space:]]*@tool([[:space:]]|$)'

const toplevel = dir => git(dir, 'rev-parse', '--show-toplevel').stdout?.replace(/\n$/, '')

function worktrees(dir) {
  const top = toplevel(dir)
  const trees = git(dir, 'worktree', 'list', '--porcelain', '-z').stdout.split('\0\0').filter(Boolean).map(block => {
    const fields = block.split('\0')
    const value = key => fields.find(field => field.startsWith(`${key} `))?.slice(key.length + 1)
    return {
      path: value('worktree'),
      branch: value('branch')?.replace('refs/heads/', '') ?? 'a detached checkout',
      skip: fields.some(field => /^(bare|prunable)/.test(field)),
    }
  })
  // In a submodule, git reports its internal .git/modules folder as the main worktree.
  if (!trees.some(tree => tree.path === top)) trees[0].path = top
  return trees.filter(tree => !tree.skip)
}

function markers(tree) {
  const { status, stdout, stderr } = git(tree.path, 'grep', '-nIz', '--untracked', '--no-color', '-E', MARKER, '--', ':(exclude,icase)*.md')
  if (status > 1) return [{ problem: `could not search ${tree.path}: ${stderr.trim()}` }]
  return [...stdout.matchAll(/([^\0]+)\0(\d+)\0([^\n]*)\n/g)].map(([, file, line, text]) => {
    // The command may itself contain " | ", so the purpose is the last part before "Replaces:".
    const parts = text.trim().match(/@tool\s+(\S.*) \| (\S.*?) \| replaces:\s*(\S.*)$/i)
    if (!parts) return { problem: `incomplete marker: ${file}:${line} (${tree.branch})` }
    const [command, purpose, replaces] = parts.slice(1).map(part => part.trim())
    return { command, purpose, replaces }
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
