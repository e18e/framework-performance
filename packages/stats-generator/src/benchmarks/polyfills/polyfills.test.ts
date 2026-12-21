import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { findPolyfills } from './polyfills.ts'

const atPolyfill = 'Array.prototype.at ??= function (index) {}'
const hasOwnPolyfill = 'Object.hasOwn = function (object, key) {}'

test('lists the browser files with polyfills, and who loads them', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'polyfills-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  const files = {
    'static/app.js': atPolyfill,
    'static/legacy.js': `${hasOwnPolyfill};${atPolyfill}`,
    'static/clean.js': 'console.log([1].at(0))',
    'server/page.js': atPolyfill,
    'server/index.html':
      '<script src="/_next/static/app.js" async=""></script>' +
      '<script src="/_next/static/legacy.js?v=1" noModule=""></script>',
  }
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(build, file)), { recursive: true })
    await writeFile(join(build, file), content)
  }

  assert.deepEqual(await findPolyfills(build), [
    {
      file: 'static/app.js',
      size: { value: atPolyfill.length, unit: 'bytes' },
      oldBrowsersOnly: false,
      features: ['array-at'],
    },
    {
      file: 'static/legacy.js',
      size: {
        value: hasOwnPolyfill.length + 1 + atPolyfill.length,
        unit: 'bytes',
      },
      oldBrowsersOnly: true,
      features: ['array-at', 'object-hasown'],
    },
  ])
})

test('leaves out the ignored features', async (t) => {
  const build = await mkdtemp(join(tmpdir(), 'polyfills-test-'))
  t.after(() => rm(build, { recursive: true, force: true }))
  await writeFile(join(build, 'app.js'), 'window.fetch = () => {}')

  assert.equal((await findPolyfills(build)).length, 1)
  assert.deepEqual(await findPolyfills(build, ['fetch']), [])
})
