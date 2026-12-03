import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countTransitiveDependencies } from './pnpm-lockfile.ts'

const lockfile = `
importers:
  .:
    dependencies:
      framework:
        specifier: 1.0.0
        version: 1.0.0(peer@2.0.0)
      unrelated:
        specifier: 1.0.0
        version: 1.0.0
    devDependencies:
      tool:
        specifier: 1.0.0
        version: 1.0.0
packages:
  framework@1.0.0: {}
  tool@1.0.0: {}
  unrelated@1.0.0: {}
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
  unrelated@1.0.0: {}
  peer@2.0.0: {}
  shared@1.0.0: {}
  shared@2.0.0: {}
  optional@1.0.0: {}
  orphan@1.0.0: {}
`

test('counts everything the direct dependencies pull in by default', () => {
  // peer, both versions of shared and optional. framework is direct even
  // though tool depends on it too, and orphan isn't reachable.
  assert.equal(countTransitiveDependencies(lockfile), 4)
})

test('counts from the given roots, following aliases and optional deps', () => {
  // peer, shared (also reached through the alias) and optional.
  assert.equal(countTransitiveDependencies(lockfile, ['framework']), 3)
})

test('does not count a root reached through another root', () => {
  // tool pulls in framework, but both are roots here.
  assert.equal(countTransitiveDependencies(lockfile, ['framework', 'tool']), 4)
})

test('rejects a root that is not a direct dependency', () => {
  assert.throws(
    () => countTransitiveDependencies(lockfile, ['shared']),
    /shared is not a direct dependency in the lockfile/,
  )
})
