import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { test } from 'node:test'
import { packagesDir } from '../../utils/paths.ts'
import { runStarterDependencies } from './run-starter-dependencies.ts'

test('counts linked files once and includes packages outside node_modules', async (t) => {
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
  const modules = join(dir, 'node_modules')
  const app = join(modules, '.pnpm', 'app@1.0.0', 'node_modules', 'app')
  mkdirSync(app, { recursive: true })
  writeFileSync(join(app, 'index.js'), 'abc')
  writeFileSync(join(modules, '.modules.yaml'), '{}')
  symlinkSync(app, join(modules, 'app'), 'junction')

  const tool = join(dir, 'tool')
  mkdirSync(tool)
  writeFileSync(join(tool, 'index.js'), 'abcd')
  symlinkSync(tool, join(modules, 'tool'), 'junction')

  const report = {
    stats: {
      extraStats: [{ name: 'duplicateDependencyCount', value: 2 }],
    },
  }

  const packageName = relative(packagesDir, dir)
  assert.deepEqual(await runStarterDependencies(packageName, report), {
    starterProd: { value: 1, unit: 'count' },
    starterDev: { value: 1, unit: 'count' },
    starterDuplicate: { value: 2, unit: 'count' },
    starterTransitive: { value: 1, unit: 'count' },
    starterDependencyInstallSize: { value: 9, unit: 'bytes' },
  })

  rmSync(tool, { recursive: true })
  const result = await runStarterDependencies(packageName, report)
  assert.equal(result.starterDependencyInstallSize.value, 5)

  rmSync(modules, { recursive: true })
  await assert.rejects(runStarterDependencies(packageName, report), {
    code: 'ENOENT',
  })
})
