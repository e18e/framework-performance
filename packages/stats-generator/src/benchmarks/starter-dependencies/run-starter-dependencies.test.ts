import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { test } from 'node:test'
import { packagesDir } from '../../utils/paths.ts'
import { runStarterDependencies } from './run-starter-dependencies.ts'

test('combines starter dependency counts with duplicate count and install size from e18e', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'starter-dependencies-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({
      dependencies: { app: '1.0.0' },
      devDependencies: { tool: '2.0.0' },
    }),
  )
  writeFileSync(
    join(dir, 'pnpm-lock.yaml'),
    `
importers:
  .:
    dependencies:
      app: { specifier: 1.0.0, version: 1.0.0 }
    devDependencies:
      tool: { specifier: 2.0.0, version: 2.0.0 }
packages:
  app@1.0.0: {}
  tool@2.0.0: {}
  tool@1.0.0: {}
snapshots:
  app@1.0.0:
    dependencies: { tool: 1.0.0 }
  tool@2.0.0: {}
  tool@1.0.0: {}
`,
  )
  const report = {
    stats: {
      installSize: 1234,
      extraStats: [{ name: 'duplicateDependencyCount', value: 5 }],
    },
  }

  assert.deepEqual(runStarterDependencies(relative(packagesDir, dir), report), {
    starterProd: { value: 1, unit: 'count' },
    starterDev: { value: 1, unit: 'count' },
    starterDuplicate: { value: 5, unit: 'count' },
    starterTransitive: { value: 1, unit: 'count' },
    starterDependencyInstallSize: { value: 1234, unit: 'bytes' },
  })
})
