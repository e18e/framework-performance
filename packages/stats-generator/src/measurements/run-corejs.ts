import { runCoreJs } from '../benchmarks/core-js/run-core-js.ts'
import { runPolyfills } from '../benchmarks/polyfills/run-polyfills.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import type { MeasurementKey } from '@framework-performance/results/benchmark-types'

async function main() {
  const { packageName, framework, projectConfig } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['coreJS', 'polyfills'])
  const measurements: readonly MeasurementKey[] = framework.measurements
  const stats: Record<string, unknown> = {}
  if (measurements.includes('coreJS')) {
    stats.coreJS = await runCoreJs(packageName, framework, projectConfig)
  }
  if (measurements.includes('polyfills')) {
    console.info('')
    stats.polyfills = await runPolyfills(packageName, projectConfig)
  }

  const outputPath = benchmarkOutputPath(packageName, 'corejs-stats.json')
  writeJsonFile(outputPath, stats)
  console.info(`\n✓ Saved polyfill stats to ${outputPath}`)
}

main().catch((error) => {
  console.error('Polyfill scan failed:', error)
  process.exitCode = 1
})
