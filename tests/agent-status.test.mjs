import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const tool = fileURLToPath(new URL('../skills/agent-status/agent-status.mjs', import.meta.url))
const root = realpathSync(mkdtempSync(join(tmpdir(), 'agent-status-')))
after(() => rmSync(root, { recursive: true, force: true }))

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' })
const project = join(root, 'ws')
const app = join(project, 'app')
const remote = join(root, 'remote.git')
mkdirSync(app, { recursive: true })
git(root, 'init', '-q', '--bare', remote)
git(app, 'init', '-q', '-b', 'main')
writeFileSync(join(app, 'a'), '1')
git(app, 'add', '.')
git(app, 'commit', '-qm', 'first')
git(app, 'remote', 'add', 'origin', remote)
git(app, 'push', '-qu', 'origin', 'main')
const feature = join(project, 'app-feature')
git(app, 'worktree', 'add', '-q', '-b', 'feat/x', feature)
writeFileSync(join(feature, 'b'), '1')
git(feature, 'add', '.')
git(feature, 'commit', '-qm', 'second')
writeFileSync(join(feature, 'c'), 'not saved')

// Old commits on a branch with an upstream, a worktree whose folder is gone, a bare repository, and one without commits.
const old = join(project, 'app-old')
git(app, 'worktree', 'add', '-q', '-b', 'feat/old', old)
git(old, 'push', '-qu', 'origin', 'feat/old')
const longAgo = { ...process.env, GIT_AUTHOR_DATE: '2020-01-01T00:00:00Z', GIT_COMMITTER_DATE: '2020-01-01T00:00:00Z' }
for (const name of ['third', 'fourth']) execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', name], { cwd: old, env: longAgo })
const gone = join(project, 'app-gone')
git(app, 'worktree', 'add', '-q', '-b', 'feat/gone', gone)
rmSync(gone, { recursive: true })
git(root, 'init', '-q', '--bare', join(project, 'store.git'))
const fresh = join(project, 'fresh')
git(root, 'init', '-q', fresh)
writeFileSync(join(fresh, 'd'), '1')

// Everything pushed long ago, a commit pushed only to another branch, a detached one, and a locked worktree whose folder is gone.
const quiet = join(project, 'app-quiet')
git(app, 'worktree', 'add', '-q', '-b', 'feat/quiet', quiet)
execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'calm'], { cwd: quiet, env: longAgo })
git(quiet, 'push', '-q', 'origin', 'feat/quiet')
const other = join(project, 'app-other')
git(app, 'worktree', 'add', '-q', '--track', '-b', 'feat/other', other, 'origin/main')
git(other, 'commit', '-q', '--allow-empty', '-m', 'elsewhere')
git(other, 'push', '-q', 'origin', 'HEAD:refs/heads/renamed')
git(app, 'worktree', 'add', '-q', '--detach', join(project, 'app-loose'))
const locked = join(project, 'app-locked')
git(app, 'worktree', 'add', '-q', '-b', 'feat/locked', locked)
git(app, 'worktree', 'lock', locked)
rmSync(locked, { recursive: true })
const sibling = join(root, 'sibling')
git(app, 'worktree', 'add', '-q', '-b', 'feat/sibling', sibling)

// A stand-in for hc that answers from a table.
const bin = join(root, 'bin')
mkdirSync(bin)
const now = Date.now()
const panes = {
  t1: { agent: 'claude-code', cwd: project, title: 'Builder', status: { state: 'working', msg: 'Running tests' }, status_ms: now - 5 * 60000 },
  t2: { agent: 'claude-code', cwd: feature, title: 'Full', status: { state: 'error', msg: 'Prompt is too long' }, status_ms: now - 125 * 60000 },
  t3: { agent: 'codex', cwd: root, title: 'Elsewhere', status: { state: 'idle' }, status_ms: now },
  t4: { agent: 'zsh', cwd: project, title: 'shell', status: null },
  t5: { agent: 'codex', cwd: '/', title: 'Moved', status: { state: 'done' }, status_ms: now, foreground: { cwd: app } },
  t6: { agent: 'codex', cwd: project, title: 'Asking', status: { state: 'blocked' }, status_ms: now },
  t7: { agent: 'codex', cwd: `${project}-old`, title: 'Similar', status: { state: 'idle' }, status_ms: now },
  t8: { agent: 'codex', cwd: project, broken: true },
  t9: { agent: 'codex', cwd: sibling, title: 'Beside', status: { state: 'idle' }, status_ms: now + 600000 },
  t10: { agent: 'codex', cwd: project, title: 'x'.repeat(60), status: { state: 'idle' }, status_ms: now - 3 * 86400000 },
}
writeFileSync(join(bin, 'hc'), `#!${process.execPath}
const panes = ${JSON.stringify(panes)}
const [command, id] = process.argv.slice(2)
if (command === 'ls') console.log(JSON.stringify({ terminals: Object.entries(panes).map(([address, { agent, cwd }]) => ({ address, agent, cwd })) }))
else if (command === 'get') console.log(panes[id].broken ? 'not json' : JSON.stringify(panes[id]))
else process.exit(9)
`)
chmodSync(join(bin, 'hc'), 0o755)
const show = (args, path = `${bin}${delimiter}${process.env.PATH}`, cwd = root) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', cwd, env: { ...process.env, PATH: path } })

test('shows this project\'s agents, their age and message', () => {
  const { stdout, status } = show([project])
  assert.equal(status, 0)
  assert.match(stdout, /t1 +claude-code +working +5m +Builder\n +Running tests/)
  assert.match(stdout, /t5 +codex +done/, 'an agent that moved into the project counts')
  assert.doesNotMatch(stdout, /Elsewhere|shell|Similar/)
  assert.match(stdout, /2 more in other folders/)
  assert.match(show([project, '--all']).stdout, /Elsewhere/)
})

test('marks an agent that needs someone', () => {
  assert.match(show([project]).stdout, /! t2 +claude-code +error +2h 5m +Full\n +Prompt is too long/)
  assert.match(show([project]).stdout, /! t6 +codex +blocked/)
  assert.doesNotMatch(show([project]).stdout, /! t1/)
})

test('says what is unsaved and not pushed, once per worktree', () => {
  const { stdout } = show([project])
  assert.match(stdout, /app-feature +feat\/x +1 unsaved, 1 not pushed\n.*second/)
  assert.match(stdout, /app +main +all saved and pushed/)
  assert.equal(stdout.match(/feat\/x/g).length, 1)
})

test('counts agents in every worktree of the project', () => {
  assert.match(show([app]).stdout, /t9 +codex +idle +0m +Beside/)
})

test('defaults to the current folder, from anywhere inside the repository', () => {
  const sub = join(feature, 'sub')
  mkdirSync(sub, { recursive: true })
  assert.match(show([], undefined, sub).stdout, /app-feature +feat\/x/)
})

test('shows days and shortens long titles', () => {
  assert.match(show([project]).stdout, /t10 +codex +idle +3d +x{49}…\n/)
})

test('counts work on any remote branch as pushed', () => {
  assert.match(show([project]).stdout, /app-other +feat\/other +all saved and pushed/)
})

test('counts every unsaved file, even when git is set to hide new ones', () => {
  writeFileSync(join(sibling, 'e'), '1')
  writeFileSync(join(sibling, 'f'), '1')
  git(app, 'config', 'status.showUntrackedFiles', 'no')
  const { stdout } = show([sibling])
  git(app, 'config', '--unset', 'status.showUntrackedFiles')
  assert.match(stdout, /sibling +feat\/sibling +2 unsaved/)
})

test('hides quiet worktrees unless asked, newest first', () => {
  const { stdout } = show([project])
  assert.doesNotMatch(stdout, /app-quiet/)
  assert.match(stdout, /1 more with nothing new today/)
  const everything = show([project, '--all']).stdout
  assert.match(everything, /app-quiet +feat\/quiet +all saved and pushed\n +\d+d ago +[0-9a-f]{7,} calm/)
  const ages = [...show([project, '--all']).stdout.matchAll(/^ {6}(\d+)([mhd]).* ago/gm)].map(([, n, unit]) => n * { m: 1, h: 60, d: 1440 }[unit])
  assert.ok(ages.length > 3)
  assert.deepEqual(ages, [...ages].sort((a, b) => a - b))
  assert.match(everything, /app-loose +detached/)
})

test('never calls an unreadable worktree saved', () => {
  assert.match(show([project]).stdout, /app-locked +! git cannot read this folder/)
})

test('never calls work pushed when git cannot count it', () => {
  const damaged = join(root, 'damaged')
  git(root, 'clone', '-q', '-b', 'main', remote, damaged)
  const refs = join(damaged, '.git', 'refs', 'remotes', 'origin')
  mkdirSync(refs, { recursive: true })
  writeFileSync(join(refs, 'broken'), `${'1'.repeat(40)}\n`)
  assert.match(show([damaged]).stdout, /damaged +! git cannot read/)
})

test('keeps spaces at the end of a folder name', () => {
  const spaced = join(root, 'spaced ')
  git(root, 'init', '-q', spaced)
  writeFileSync(join(spaced, 'g'), '1')
  assert.match(show([spaced]).stdout, /1 unsaved/)
})

test('says when there are no agents or repositories', () => {
  const nothing = join(root, 'nothing')
  mkdirSync(nothing)
  assert.match(show([nothing]).stdout, /Agents in nothing\n +none\n/)
  assert.match(show([nothing]).stdout, /no git repository here/)
})

test('still shows the work when hc answers with nonsense', () => {
  const odd = join(root, 'odd')
  mkdirSync(odd)
  for (const answer of ['nonsense', '{"terminals":{}}']) {
    writeFileSync(join(odd, 'hc'), `#!/bin/sh\necho '${answer}'\n`)
    chmodSync(join(odd, 'hc'), 0o755)
    const { stdout, status } = show([project], `${odd}${delimiter}${process.env.PATH}`)
    assert.equal(status, 0)
    assert.match(stdout, /not available/)
    assert.match(stdout, /feat\/x/)
  }
})

test('keeps showing old work until it is pushed', () => {
  assert.match(show([project]).stdout, /app-old +feat\/old +2 not pushed\n.*fourth/)
})

test('skips bare repositories and worktrees whose folder is gone', () => {
  assert.doesNotMatch(show([project, '--all']).stdout, /app-gone|store\.git/)
})

test('handles a repository without commits', () => {
  assert.match(show([project]).stdout, /fresh .*1 unsaved\n +no commits yet/)
})

test('works through a symlinked folder', () => {
  const link = join(root, 'link')
  symlinkSync(project, link)
  assert.match(show([link]).stdout, /t1 +claude-code/)
})

test('fails clearly when the folder does not exist', () => {
  const { stderr, status } = show([join(root, 'nope')])
  assert.equal(status, 1)
  assert.match(stderr, /^agent-status: no such folder: .*nope\n$/)
})

test('leaves the git index alone', () => {
  const index = join(app, '.git', 'index')
  utimesSync(join(app, 'a'), new Date(), new Date(Date.now() - 60000))
  const before = readFileSync(index)
  show([project])
  assert.ok(before.equals(readFileSync(index)))
})

test('still shows the work without hc', () => {
  const only = join(root, 'only-git')
  mkdirSync(only)
  const real = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).trim()
  writeFileSync(join(only, 'git'), `#!/bin/sh\nexec "${real}" "$@"\n`)
  chmodSync(join(only, 'git'), 0o755)
  const { stdout, status } = show([project], only)
  assert.equal(status, 0)
  assert.match(stdout, /not available/)
  assert.match(stdout, /feat\/x/)
})

test('changes nothing', () => {
  const before = [git(feature, 'status', '--porcelain').toString(), git(app, 'for-each-ref').toString(), readdirSync(feature).join()]
  show([project, '--all'])
  assert.deepEqual([git(feature, 'status', '--porcelain').toString(), git(app, 'for-each-ref').toString(), readdirSync(feature).join()], before)
})
