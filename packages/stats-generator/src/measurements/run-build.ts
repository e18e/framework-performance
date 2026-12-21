import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runBuild } from '../benchmarks/build/run-build.ts'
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
  requireMeasurements(framework, [
    'buildDuration',
    'coreJS',
    'browserBaseline',
    'cssBaseline',
    'polyfills',
  ])

  console.info(`Running build benchmark for ${framework.displayName}...`)
  const buildDuration = runBuild(projectConfig, measurementsConfig.build.runs)

  const outputPath = benchmarkOutputPath(packageName, 'build-stats.json')
  writeJsonFile(outputPath, { buildDuration })
  console.info(`\n✓ Saved ${packageName} (Build)`)
} catch (error) {
  console.error('Build benchmark failed:', error)
  process.exitCode = 1
}
