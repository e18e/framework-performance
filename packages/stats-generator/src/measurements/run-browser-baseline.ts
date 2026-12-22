import { runBrowserBaseline } from '../benchmarks/browser-baseline/run-browser-baseline.ts'
import { browserBuildPath } from '../benchmarks/shared/browser-build-files.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'

async function main() {
  const { packageName, projectConfig, framework } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['browserBaseline'])
  const browserBaseline = await runBrowserBaseline(
    packageName,
    browserBuildPath(packageName, projectConfig),
  )

  const outputPath = benchmarkOutputPath(
    packageName,
    'browser-baseline-stats.json',
  )
  writeJsonFile(outputPath, { browserBaseline })
  console.info(`\n✓ Saved browser baseline stats to ${outputPath}`)
}

main().catch((error) => {
  console.error('Browser baseline scan failed:', error)
  process.exitCode = 1
})
