import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runDevServer } from '../benchmarks/dev-server/run-dev-server.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import { writeJsonFile } from '../utils/files.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'

try {
  const { packageName, framework, projectConfig } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['devServerStartUpDuration'])

  console.info(`Running dev server benchmark for ${framework.displayName}...`)
  const devServerStartUpDuration = await runDevServer(
    projectConfig,
    measurementsConfig.devServer.runs,
  )

  const outputPath = benchmarkOutputPath(packageName, 'dev-server-stats.json')
  writeJsonFile(outputPath, { devServerStartUpDuration })
  console.info(`\n✓ Saved ${packageName} (Dev Server)`)
} catch (error) {
  console.error('Dev server benchmark failed:', error)
  process.exitCode = 1
}
