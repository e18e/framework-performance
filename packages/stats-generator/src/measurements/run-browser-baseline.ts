import {
  runBrowserBaselineScan,
  runCssBaseline,
} from '../benchmarks/browser-baseline/run-scan.ts'
import { browserBuildPath } from '../benchmarks/shared/browser-build-files.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import type { MeasurementKey } from '@framework-performance/results/benchmark-types'

async function main() {
  const { packageName, projectConfig, framework } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['browserBaseline', 'cssBaseline'])
  const measurements: readonly MeasurementKey[] = framework.measurements
  const buildOutputPath = browserBuildPath(packageName, projectConfig)
  console.info(
    `Scanning browser baseline features in ${packageName} build output...\n`,
  )
  console.info(`  Build output: ${buildOutputPath}`)

  const stats: Record<string, unknown> = {}
  if (measurements.includes('browserBaseline')) {
    stats.browserBaseline = await runBrowserBaselineScan(
      packageName,
      buildOutputPath,
    )
  }
  if (measurements.includes('cssBaseline')) {
    stats.cssBaseline = await runCssBaseline(buildOutputPath)
  }

  const outputPath = benchmarkOutputPath(
    packageName,
    'browser-baseline-stats.json',
  )
  writeJsonFile(outputPath, stats)
  console.info(`\n✓ Saved browser baseline stats to ${outputPath}`)
}

main().catch((error) => {
  console.error('Browser baseline scan failed:', error)
  process.exit(1)
})
