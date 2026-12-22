import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { runBrowserBaselineScan } from './run-scan.ts'

test('scans the browser js and css files in one result', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'browser-baseline-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  const files = {
    'assets/app.js': 'structuredClone({})',
    'assets/app.css': '.a { display: grid }',
    'index.html': '<style>.b { aspect-ratio: 1 }</style>',
    'server/app.css': '.c { container-type: inline-size }',
  }
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(build, file)), { recursive: true })
    await writeFile(join(build, file), content)
  }

  const result = await runBrowserBaselineScan('starter-test', build)

  assert.deepEqual(
    result.baselineFeatures.map(({ id }) => id),
    ['display', 'grid', 'selectors', 'structured-clone'],
  )
})

test('leaves out css features that browsers skip safely', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'browser-baseline-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  await writeFile(
    join(build, 'app.css'),
    '.a { cursor: pointer; display: grid }',
  )

  const result = await runBrowserBaselineScan('starter-test', build)
  const ids = result.baselineFeatures.map(({ id }) => id)

  assert.ok(ids.includes('grid'))
  assert.ok(!ids.includes('cursor'))
})
