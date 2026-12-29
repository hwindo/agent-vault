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

function agents(root) {
  const list = run('hc', ['ls', '--json'])
  if (list.error || list.status) return { problem: 'agent panes: not available (hc did not answer)' }
  const rows = []
  let elsewhere = 0
  for (const { address, agent, cwd } of JSON.parse(list.stdout).terminals) {
    const detail = run('hc', ['get', address, '--json'])
    if (detail.status) continue
    const { title, status, status_ms: since, foreground } = JSON.parse(detail.stdout)
    // Plain shells have no agent status.
    if (!status?.state) continue
    if (!all && !inside(cwd, root) && !inside(foreground?.cwd, root)) { elsewhere++; continue }
    rows.push({ address, agent, state: status.state, since, title: title ?? '', message: status.msg ?? '' })
  }
  return { rows, elsewhere }
}

function trees(root) {
  const top = git(root, 'rev-parse', '--show-toplevel').stdout?.trim()
  const starts = top ? [top] : readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => join(root, entry.name))
  const paths = new Set()
  for (const start of starts) {
    const { status, stdout } = git(start, 'worktree', 'list', '--porcelain', '-z')
    if (status) continue
    for (const block of stdout.split('\0\0').filter(Boolean)) {
      const fields = block.split('\0')
      if (!fields.some(field => /^(bare|prunable)/.test(field))) paths.add(fields[0].slice('worktree '.length))
    }
  }
  return [...paths].map(path => {
    const [when, hash, subject] = git(path, 'log', '-1', '--format=%ct%x00%h%x00%s').stdout.trim().split('\0')
    const unsaved = git(path, 'status', '--porcelain').stdout.split('\n').filter(Boolean).length
    // Without an upstream, count what no remote branch has.
    const upstream = git(path, 'rev-list', '--count', '@{u}..HEAD')
    const unpushed = Number((upstream.status ? git(path, 'rev-list', '--count', 'HEAD', '--not', '--remotes') : upstream).stdout.trim())
    return { path, branch: git(path, 'branch', '--show-current').stdout.trim() || 'detached', when: Number(when) * 1000, hash, subject, unsaved, unpushed }
  }).sort((a, b) => b.when - a.when)
}

const { rows, elsewhere, problem } = agents(dir)
console.log(all ? 'Agents (all)' : `Agents in ${basename(dir)}`)
if (problem) console.log(`  ! ${problem}`)
else if (!rows.length) console.log('  none')
for (const { address, agent, state, since, title, message } of rows ?? []) {
  const stuck = ['error', 'blocked'].includes(state)
  console.log(`  ${stuck ? '!' : ' '} ${address.padEnd(5)} ${agent.padEnd(12)} ${state.padEnd(8)} ${(since ? age(since) : '').padEnd(8)} ${short(title, 50)}`)
  if (message) console.log(`            ${short(message, 90)}`)
}

if (elsewhere) console.log(`  ${elsewhere} more in other folders (--all shows them)`)

const work = trees(dir)
const recent = work.filter(tree => all || tree.unsaved || tree.unpushed || Date.now() - tree.when < DAY)
console.log('\nWork')
if (!work.length) console.log('  no git repository here or directly inside')
for (const { path, branch, when, hash, subject, unsaved, unpushed } of recent) {
  const state = [unsaved && `${unsaved} unsaved`, unpushed && `${unpushed} not pushed`].filter(Boolean).join(', ') || 'all saved and pushed'
  console.log(`  ${basename(path)}  ${branch}  ${state}\n      ${hash ? `${age(when)} ago  ${hash} ${short(subject, 80)}` : 'no commits yet'}`)
}
if (work.length > recent.length) console.log(`  ${work.length - recent.length} more with nothing new today (--all shows them)`)
