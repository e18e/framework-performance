import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { runCssBaseline } from './run-scan.ts'

test('scans the browser css files and the styles in built html', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'css-baseline-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  const files = {
    'assets/app.css': '.a { display: grid }',
    'index.html':
      '<style>.b { aspect-ratio: 1 }</style>' +
      '<p style="accent-color: red">a</p>' +
      "<p style='text-wrap: balance'>b</p>",
    'server/app.css': '.c { container-type: inline-size }',
  }
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(build, file)), { recursive: true })
    await writeFile(join(build, file), content)
  }

  const result = await runCssBaseline(build)

  assert.deepEqual(
    result.baselineFeatures.map(({ id }) => id),
    [
      'accent-color',
      'aspect-ratio',
      'display',
      'grid',
      'selectors',
      'text-wrap',
      'text-wrap-balance',
    ],
  )
})

test('reads a style attribute as declarations, not a rule', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'css-baseline-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  await writeFile(
    join(build, 'index.html'),
    '<p style="accent-color: red">a</p>',
  )

  const result = await runCssBaseline(build)

  assert.deepEqual(
    result.baselineFeatures.map(({ id }) => id),
    ['accent-color'],
  )
})
