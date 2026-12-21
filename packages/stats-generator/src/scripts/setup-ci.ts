import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import type { MeasurementKey } from '@framework-performance/results/benchmark-types'
import type { FrameworkConfig } from '../types.ts'
import { affectedFrameworks } from './ci-frameworks.ts'

function changedFiles(base: string | undefined) {
  if (!base) return []

  try {
    // A multi-commit push can start before the shallow checkout.
    if (spawnSync('git', ['cat-file', '-e', base]).status !== 0) {
      execFileSync('git', ['fetch', '--depth=1', 'origin', base])
    }
    return execFileSync(
      'git',
      ['diff', '--no-renames', '--name-only', '-z', base, 'HEAD'],
      { encoding: 'utf8' },
    )
      .split('\0')
      .filter(Boolean)
  } catch (error) {
    console.warn('Unable to compare commits. Running all frameworks.', error)
    return []
  }
}

export function benchmarkMatrices(frameworks: FrameworkConfig[]) {
  function matrix(project: 'starter' | 'app', ...keys: MeasurementKey[]) {
    return frameworks.flatMap(
      ({ name, displayName, measurements, ...config }) => {
        const target = config[project]
        if (!target || !keys.some((key) => measurements.includes(key)))
          return []
        return [{ name, displayName, package: target.package, measurements }]
      },
    )
  }

  return {
    install: matrix('starter', 'installDuration', 'dependencyCounts'),
    build: matrix(
      'starter',
      'buildDuration',
      'coreJS',
      'browserBaseline',
      'cssBaseline',
      'polyfills',
    ),
    devServer: matrix('starter', 'devServerStartUpDuration'),
    dependencies: matrix('starter', 'dependencyCounts', 'minimumNodeVersion'),
    ssrThroughput: matrix('app', 'ssrThroughput'),
    ssrLoad: matrix('app', 'ssrLoad'),
    ssrLoadRouterLinks: matrix('app', 'ssrLoadRouterLinks'),
    csrLighthouse: matrix('app', 'csrLighthouse'),
    ssrLighthouse: matrix('app', 'ssrLighthouse'),
    ssrInitialLoad: matrix('app', 'ssrInitialLoad'),
    ssrInitialLoadImages: matrix('app', 'ssrInitialLoadImages'),
    ssrInitialLoadFrameworkImages: matrix(
      'app',
      'ssrInitialLoadFrameworkImages',
    ),
  }
}

if (import.meta.main) {
  const { BASE_SHA, GITHUB_OUTPUT, GITHUB_ENV } = process.env
  if (!GITHUB_OUTPUT || !GITHUB_ENV)
    throw new Error('Missing GitHub Actions output paths')

  const frameworks = affectedFrameworks(changedFiles(BASE_SHA))
  const names = frameworks.map(({ name }) => name).join(',')
  const matrices = benchmarkMatrices(frameworks)
  console.log('Selected frameworks:', names)
  appendFileSync(GITHUB_ENV, `CI_FRAMEWORKS=${names}\n`)
  appendFileSync(
    GITHUB_OUTPUT,
    `frameworks=${names}\nmatrices=${JSON.stringify(matrices)}\n`,
  )
}
