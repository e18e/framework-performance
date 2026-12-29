import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatPolyfillCells, preparePolyfills } from './polyfills.ts'

const file = (
  features: { id: string; compatKeys: string[] }[],
  oldBrowsersOnly = false,
) => ({
  file: 'chunk.js',
  size: { value: 1, unit: 'bytes' as const },
  oldBrowsersOnly,
  features,
})

const arrayAt = {
  id: 'array-at',
  compatKeys: ['javascript.builtins.Array.at'],
}
const optionalChaining = {
  id: 'object-object',
  compatKeys: ['javascript.operators.optional_chaining'],
}
const canParse = { id: 'url-canparse', compatKeys: ['api.URL.canParse_static'] }
const unknown = {
  id: 'not-a-feature',
  compatKeys: ['javascript.builtins.Array.notReal'],
}

test('lists each polyfill once with a readable name', () => {
  assert.deepEqual(
    preparePolyfills([
      file([optionalChaining, canParse]),
      file([optionalChaining, arrayAt]),
    ]).widelyAvailable,
    ['Array.at', 'optional chaining', 'URL.canParse'],
  )
})

test('keeps polyfills that are not widely available apart', () => {
  const { widelyAvailable, notWidelyAvailable } = preparePolyfills([
    file([arrayAt, unknown]),
  ])
  assert.deepEqual(widelyAvailable, ['Array.at'])
  assert.deepEqual(notWidelyAvailable, ['Array.notReal'])
})

test('keeps files for old browsers apart', () => {
  const polyfills = preparePolyfills([file([arrayAt], true)])
  assert.deepEqual(polyfills.oldBrowsersOnly, ['Array.at'])
  assert.deepEqual(polyfills.widelyAvailable, [])
})

test('formats the table cells', () => {
  assert.deepEqual(
    formatPolyfillCells([
      file([arrayAt, canParse, unknown]),
      file([arrayAt], true),
    ]),
    {
      everyBrowser: 'Array.at +2 more',
      widelyAvailable: '2 of 3',
      oldBrowsersOnly: '1',
    },
  )
  assert.equal(formatPolyfillCells([]).everyBrowser, 'None')
  assert.equal(formatPolyfillCells(undefined).everyBrowser, '—')
})
