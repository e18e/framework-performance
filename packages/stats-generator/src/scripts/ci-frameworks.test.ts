import assert from 'node:assert/strict'
import { test } from 'node:test'
import { frameworksConfig } from '@framework-performance/results/frameworks-config'
import { affectedFrameworks, ciFrameworks } from './ci-frameworks.ts'
import { benchmarkMatrices } from './setup-ci.ts'

const app = 'packages/app-tanstack-start-react/package.json'

test('app and starter changes select one complete framework', () => {
  assert.deepEqual(
    affectedFrameworks([
      app,
      'packages/starter-tanstack-start-react/pnpm-lock.yaml',
      'packages/docs/src/example.astro',
      'packages/results/data/next/latest.json',
    ]),
    ciFrameworks('tanstack'),
  )
})

test('selects multiple frameworks including the app-only baseline', () => {
  assert.deepEqual(
    affectedFrameworks([
      app,
      'packages/app-baseline-html/index.html',
      'packages/starter-next-js/package.json',
    ]),
    ciFrameworks('tanstack,baseline-html,next'),
  )
})

test('shared or unknown changes override framework selection', () => {
  for (const path of [
    'packages/stats-generator/src/scripts/setup-ci.ts',
    'packages/results/src/frameworks-config.ts',
    '.github/workflows/measure-framework.yml',
    'pnpm-lock.yaml',
    'packages/app-unknown/package.json',
  ]) {
    assert.deepEqual(affectedFrameworks([app, path]), frameworksConfig)
  }
})

test('scheduled, manual and unavailable diffs use all frameworks', () => {
  assert.deepEqual(affectedFrameworks([]), frameworksConfig)
})

test('validation rejects incomplete or invalid selection metadata', () => {
  for (const selection of ['', 'tanstack,unknown', 'next,next']) {
    assert.throws(
      () => ciFrameworks(selection),
      /Invalid CI framework selection/,
    )
  }
})

test('matrices use the correct project and skip unsupported measurements', () => {
  const matrices = benchmarkMatrices(ciFrameworks('baseline-html,tanstack'))
  assert.deepEqual(
    matrices.install.map((row) => row.package),
    ['starter-tanstack-start-react'],
  )
  assert.deepEqual(
    matrices.ssrLoad.map((row) => row.package),
    ['app-baseline-html', 'app-tanstack-start-react'],
  )
  assert.deepEqual(
    matrices.ssrLoadRouterLinks.map((row) => row.name),
    ['tanstack'],
  )
  assert.deepEqual(matrices.ssrInitialLoadFrameworkImages, [])
})
