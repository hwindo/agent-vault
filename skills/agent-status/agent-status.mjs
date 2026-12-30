#!/usr/bin/env node
// agent-status.mjs [dir] [--all]. Read-only: what each agent is doing and what work is saved.
import { spawnSync } from 'node:child_process'
import { readdirSync, realpathSync, statSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'

// Without optional locks, git status leaves the index alone while other agents work.
const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0' }
const run = (command, args) => spawnSync(command, args, { encoding: 'utf8', timeout: 10000, maxBuffer: 64 * 1024 * 1024, env })
const git = (cwd, ...args) => run('git', ['-C', cwd, ...args])
const args = process.argv.slice(2)
const all = args.includes('--all')
const given = resolve(args.find(arg => !arg.startsWith('--')) ?? '.')
if (!statSync(given, { throwIfNoEntry: false })?.isDirectory()) {
  console.error(`agent-status: no such folder: ${given}`)
  process.exit(1)
}
const dir = realpathSync(given)
const DAY = 86400000

function age(ms) {
  const minutes = Math.max(0, Math.floor((Date.now() - ms) / 60000))
  return minutes < 60 ? `${minutes}m` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${Math.floor(minutes / 1440)}d`
}
const inside = (path, parent) => path === parent || path?.startsWith(parent + sep)
const short = (text, length) => (text.length > length ? `${text.slice(0, length - 1)}…` : text)

function hc(...args) {
  const { status, stdout } = run('hc', [...args, '--json'])
  try { return status === 0 ? JSON.parse(stdout) : undefined } catch { return undefined }
}

function agents(roots) {
  const list = hc('ls')
  if (!Array.isArray(list?.terminals)) return { problem: 'agent panes: not available (hc did not answer)' }
  const rows = []
  let elsewhere = 0
  for (const { address, agent, cwd } of list.terminals) {
    const { title, status, status_ms: since, foreground } = hc('get', address) ?? {}
    // Plain shells have no agent status.
    if (!status?.state) continue
    if (!all && !roots.some(root => inside(cwd, root) || inside(foreground?.cwd, root))) { elsewhere++; continue }
    rows.push({ address, agent, state: status.state, since, title: title ?? '', message: status.msg ?? '' })
  }
  return { rows, elsewhere }
}

function trees(root) {
  const top = git(root, 'rev-parse', '--show-toplevel').stdout?.replace(/\n$/, '')
  const starts = top ? [top] : readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => join(root, entry.name))
  const paths = new Set()
  for (const start of starts) {
    const { stdout } = git(start, 'worktree', 'list', '--porcelain', '-z')
    for (const block of stdout.split('\0\0').filter(Boolean)) {
      const fields = block.split('\0')
      if (!fields.some(field => /^(bare|prunable)/.test(field))) paths.add(fields[0].slice('worktree '.length))
    }
  }
  return [...paths].map(path => {
    const [when, hash, subject] = git(path, 'log', '-1', '--format=%ct%x00%h%x00%s').stdout.trim().split('\0')
    const changes = git(path, 'status', '--porcelain', '--untracked-files=normal')
    const unsaved = changes.stdout.split('\n').filter(Boolean).length
    // Pushed means some remote branch has it, as of the last fetch.
    const ahead = git(path, 'rev-list', '--count', 'HEAD', '--not', '--remotes')
    const unpushed = Number(ahead.stdout.trim())
    // Counting also fails before the first commit, which is not a problem.
    const unreadable = changes.status !== 0 || (hash !== undefined && ahead.status !== 0)
    return { path, branch: git(path, 'branch', '--show-current').stdout.trim() || 'detached', when: Number(when) * 1000, hash, subject, unsaved, unpushed, unreadable }
  }).sort((a, b) => b.when - a.when)
}

const work = trees(dir)
const { rows, elsewhere, problem } = agents([dir, ...work.map(tree => tree.path)])
console.log(all ? 'Agents (all)' : `Agents in ${basename(dir)}`)
if (problem) console.log(`  ! ${problem}`)
else if (!rows.length) console.log('  none')
for (const { address, agent, state, since, title, message } of rows ?? []) {
  const stuck = ['error', 'blocked'].includes(state)
  console.log(`  ${stuck ? '!' : ' '} ${address.padEnd(5)} ${agent.padEnd(12)} ${state.padEnd(8)} ${(since ? age(since) : '').padEnd(8)} ${short(title, 50)}`)
  if (message) console.log(`            ${short(message, 90)}`)
}

if (elsewhere) console.log(`  ${elsewhere} more in other folders (--all shows them)`)

const recent = work.filter(tree => all || tree.unreadable || tree.unsaved || tree.unpushed || Date.now() - tree.when < DAY)
console.log('\nWork')
if (!work.length) console.log('  no git repository here or directly inside')
for (const { path, branch, when, hash, subject, unsaved, unpushed, unreadable } of recent) {
  if (unreadable) { console.log(`  ${basename(path)}  ! git cannot read this folder`); continue }
  const state = [unsaved && `${unsaved} unsaved`, unpushed && `${unpushed} not pushed`].filter(Boolean).join(', ') || 'all saved and pushed'
  console.log(`  ${basename(path)}  ${branch}  ${state}\n      ${hash ? `${age(when)} ago  ${hash} ${short(subject, 80)}` : 'no commits yet'}`)
}
if (work.length > recent.length) console.log(`  ${work.length - recent.length} more with nothing new today (--all shows them)`)
