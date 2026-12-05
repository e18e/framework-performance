import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readBenchmarkResult } from '@framework-performance/results/storage'
import { frameworksConfig } from '@framework-performance/results/frameworks-config'
import { processCIStats } from '../../scripts/save-ci-stats.ts'

test('CI keeps SSR Lighthouse results and the browser version for the HTML baseline', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'ssr-lighthouse-baseline-ci-'))
  const framework = frameworksConfig.find(
    (framework) => framework.name === 'baseline-html',
  )!
  const options = {
    validateOnly: true,
    frameworks: [{ ...framework, measurements: ['ssrLighthouse' as const] }],
  }
  const previous = readBenchmarkResult('baseline-html')!
  // Any stored SSR Lighthouse result has the shape the benchmark writes.
  const { ssrLighthouse } = readBenchmarkResult('astro')!
  assert.ok(ssrLighthouse)
  try {
    mkdirSync(join(directory, 'prepared-results'))
    writeFileSync(
      join(directory, 'prepared-results', 'baseline-html.json'),
      JSON.stringify({
        framework: 'baseline-html',
        frameworkVersion: previous.frameworkVersion,
        frameworkReleasedAt: previous.frameworkReleasedAt,
        projects: previous.projects,
        timingMeasuredAt: previous.timingMeasuredAt,
        runner: previous.runner,
        browserVersion: 'Google Chrome 156',
      }),
    )
    mkdirSync(join(directory, 'ssrLighthouse-stats-baseline-html'))
    writeFileSync(
      join(
        directory,
        'ssrLighthouse-stats-baseline-html',
        'ssrLighthouse-stats.json',
      ),
      JSON.stringify({
        frameworkVersion: previous.frameworkVersion,
        ssrLighthouse,
      }),
    )
    const result = (await processCIStats(directory, options)).get(
      'baseline-html',
    )
    assert.equal(result?.browserVersion, 'Google Chrome 156')
    assert.equal(
      result?.ssrLighthouse?.firstContentfulPaint.median,
      ssrLighthouse.firstContentfulPaint.median,
    )
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
