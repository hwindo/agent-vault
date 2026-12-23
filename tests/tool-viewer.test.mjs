import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const viewer = fileURLToPath(new URL('../skills/tool-viewer/tool-viewer.mjs', import.meta.url))
const root = realpathSync(mkdtempSync(join(tmpdir(), 'tool-viewer-')))
after(() => rmSync(root, { recursive: true, force: true }))

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, stdio: 'pipe' })
const view = dir => spawnSync(process.execPath, [viewer, dir], { encoding: 'utf8' })
const repo = (name, files) => {
  const dir = join(root, name)
  mkdirSync(dir, { recursive: true })
  git(dir, 'init', '-q', '-b', 'main')
  for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text)
  git(dir, 'add', '.')
  git(dir, 'commit', '-qm', 'x')
  return dir
}

const app = repo('ws/app', {
  'verify.sh': '#!/bin/sh\n# @tool pnpm verify | Runs the tests | Replaces: starting servers by hand\n',
  'broken.sh': '# @tool pnpm broken\n',
  'plain.sh': 'echo "@tool not a marker | x | Replaces: y"\n',
  'README.md': '# @tool pnpm docs | Example only | Replaces: nothing\n',
  '.gitignore': 'ignored.sh\n',
})
const other = join(root, 'app-other')
git(app, 'worktree', 'add', '-q', '-b', 'feat/other', other)
writeFileSync(join(other, 'new.mjs'), '// @tool node new.mjs | Checks the machine | Replaces: checking by hand\n')
writeFileSync(join(app, 'ignored.sh'), '# @tool ignored | x | Replaces: y\n')

test('lists a marked tool once, without noise', () => {
  const { stdout, status } = view(app)
  assert.equal(status, 0)
  assert.match(stdout, /^app: 2 tools$/m)
  assert.equal(stdout.match(/pnpm verify/g).length, 1)
  assert.match(stdout, /Runs the tests\n +replaces: starting servers by hand/)
  assert.doesNotMatch(stdout, /not a marker|pnpm docs|ignored/)
})

test('says where a tool lives when this worktree lacks it', () => {
  assert.match(view(app).stdout, /node new\.mjs[^]*not marked on this branch, see feat\/other in .*app-other/)
  assert.doesNotMatch(view(other).stdout, /not marked on this branch/)
})

test('works from a subfolder', () => {
  mkdirSync(join(app, 'sub'))
  assert.match(view(join(app, 'sub')).stdout, /pnpm verify/)
})

test('reports an incomplete marker', () => {
  assert.match(view(app).stdout, /incomplete marker: broken\.sh:1/)
})

test('lists each repo in a workspace folder once', () => {
  repo('ws/empty', { 'a.txt': 'a' })
  git(app, 'worktree', 'add', '-q', '-b', 'feat/beside', join(root, 'ws/app-beside'))
  const { stdout } = view(join(root, 'ws'))
  assert.match(stdout, /^app: 2 tools$/m)
  assert.match(stdout, /^empty: no marked tools/m)
  assert.equal(stdout.match(/^\S.*:/gm).length, 2)
})

test('fails clearly when there is no repo', () => {
  mkdirSync(join(root, 'none'))
  const { status, stderr } = view(join(root, 'none'))
  assert.equal(status, 2)
  assert.match(stderr, /No git repository/)
})

test('keeps pipes in the command and in the replaced work', () => {
  const dir = repo('pipes', { 'a.sh': '# @tool cat x | sort | Sorts output | Replaces: sort | uniq by hand\n' })
  assert.match(view(dir).stdout, /  cat x \| sort\n +Sorts output\n +replaces: sort \| uniq by hand/)
})

test('reports a marker with nothing after it', () => {
  assert.match(view(repo('bare', { 'a.sh': '# @tool\n' })).stdout, /incomplete marker: a\.sh:1/)
})

test('skips binary files and Markdown in any case', () => {
  const marker = '# @tool x | y | Replaces: z\n'
  const dir = repo('skips', { 'a.bin': `\0\n${marker}`, 'A.MD': marker })
  assert.match(view(dir).stdout, /^skips: no marked tools\n\n$/)
  writeFileSync(join(dir, 'b.sh'), '# @tool\n')
  assert.match(view(dir).stdout, /! incomplete marker: b\.sh:1/)
})

test('ignores a worktree whose folder is gone', () => {
  const dir = repo('gone', { 'a.txt': 'a' })
  git(dir, 'worktree', 'add', '-q', '-b', 'old', join(root, 'gone-old'))
  rmSync(join(root, 'gone-old'), { recursive: true })
  assert.match(view(dir).stdout, /^gone: no marked tools\n\n$/)
})

test('handles newlines in file and worktree names', () => {
  const dir = repo('lines', { 'new\nfile.sh': '# @tool one | x | Replaces: y\n' })
  const linked = join(root, 'new\ntree')
  git(dir, 'worktree', 'add', '-q', '-b', 'linked', linked)
  writeFileSync(join(linked, 'b.sh'), '# @tool two | x | Replaces: y\n')
  assert.match(view(dir).stdout, /^lines: 2 tools$/m)
  writeFileSync(join(dir, 'new\nfile.sh'), '# @tool\n')
  assert.match(view(dir).stdout, /incomplete marker: new\nfile\.sh:1/)
})

test('works inside a submodule', () => {
  const dir = repo('parent', { 'a.txt': 'a' })
  git(dir, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', app, 'sub')
  assert.match(view(join(dir, 'sub')).stdout, /^sub: 1 tool$[^]*pnpm verify/m)
  assert.doesNotMatch(view(join(dir, 'sub')).stdout, /not marked on this branch/)
})

test('reads files with Windows line endings', () => {
  const dir = repo('crlf', { 'a.sh': '# @tool one | x | Replaces: y\r\n', 'b.sh': '# @tool\r\n' })
  assert.match(view(dir).stdout, /^crlf: 1 tool\n\n  one\n +x\n +replaces: y\n\n  ! incomplete marker: b\.sh:1 /)
})

test('reports a blank description', () => {
  assert.match(view(repo('blank', { 'a.sh': '# @tool one |   | Replaces: y\n' })).stdout, /^blank: no marked tools\n\n  ! incomplete marker: a\.sh:1/)
})
