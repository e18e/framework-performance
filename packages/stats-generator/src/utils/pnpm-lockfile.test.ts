import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { writeJsonFile } from './files.ts'
import { getDependencyGraph, resolveIsolatedLockfile } from './pnpm-lockfile.ts'

const lockfile = `
importers:
  .:
    dependencies:
      framework:
        specifier: 1.0.0
        version: 1.0.0(peer@2.0.0)
    devDependencies:
      tool:
        specifier: 1.0.0
        version: 1.0.0
packages:
  framework@1.0.0: {}
  tool@1.0.0: {}
  peer@2.0.0: {}
  shared@1.0.0: {}
  shared@2.0.0: {}
  optional@1.0.0: {}
  orphan@1.0.0: {}
snapshots:
  framework@1.0.0(peer@2.0.0):
    dependencies:
      peer: 2.0.0
      shared: 1.0.0
      shared-alias: shared@1.0.0
    optionalDependencies:
      optional: 1.0.0
  tool@1.0.0:
    dependencies:
      shared: 2.0.0
      framework: 1.0.0(peer@2.0.0)
  peer@2.0.0: {}
  shared@1.0.0: {}
  shared@2.0.0: {}
  optional@1.0.0: {}
  orphan@1.0.0: {}
`

test('counts reachable versions once, excluding direct dependencies and orphans', () => {
  assert.equal(getDependencyGraph(lockfile).transitiveCount, 4)
})

test('isolated resolution only supplies an optional peer when selected', () => {
  using fixture = mkdtempDisposableSync(join(tmpdir(), 'starter-fixture-'))
  using packages = mkdtempDisposableSync(join(tmpdir(), 'packages-fixture-'))
  const dir = fixture.path
  writeFileSync(
    join(dir, 'pnpm-workspace.yaml'),
    'packages: ["."]\noffline: true\n',
  )
  writeJsonFile(join(packages.path, 'framework/package.json'), {
    name: 'framework',
    version: '1.0.0',
    peerDependencies: { tool: '*' },
    peerDependenciesMeta: { tool: { optional: true } },
  })
  writeJsonFile(join(packages.path, 'tool/package.json'), {
    name: 'tool',
    version: '1.0.0',
  })
  const dependencies = { framework: `file:${join(packages.path, 'framework')}` }
  const devDependencies = { tool: `file:${join(packages.path, 'tool')}` }
  writeJsonFile(join(dir, 'package.json'), { dependencies, devDependencies })

  execFileSync('pnpm', ['install', '--lockfile-only', '--no-frozen-lockfile'], {
    cwd: dir,
  })

  const core = resolveIsolatedLockfile(dir, { dependencies })
  assert.doesNotMatch(core, /\(tool@/)
  assert.equal(getDependencyGraph(core).packageKeys.size, 1)

  const firstParty = resolveIsolatedLockfile(dir, {
    dependencies,
    devDependencies,
  })
  assert.match(firstParty, /\(tool@/)
  assert.equal(getDependencyGraph(firstParty).transitiveCount, 0)
})
