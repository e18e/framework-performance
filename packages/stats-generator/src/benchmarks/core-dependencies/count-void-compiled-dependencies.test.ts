import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countVoidCompiledDependencies } from './count-void-compiled-dependencies.ts'

test('counts unique inlined packages and skips manifest-only dependencies', () => {
  const manifest = {
    inlinedDependencies: ['picocolors', '@clack/core', 'picocolors'],
    manifestOnlyDependencies: ['vite-plus'],
  }

  assert.equal(countVoidCompiledDependencies(manifest), 2)
})

test('rejects missing, empty or malformed Void dependency lists', () => {
  for (const inlinedDependencies of [
    undefined,
    [],
    { untyped: '2.0.0' },
    [' '],
  ]) {
    assert.throws(
      () => countVoidCompiledDependencies({ inlinedDependencies }),
      /inlinedDependencies/,
    )
  }
})
