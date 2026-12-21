import { runCoreDependencies } from '../benchmarks/core-dependencies/run-core-dependencies.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'

try {
  const { packageName, framework, projectConfig } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['dependencyCounts'])

  const dependencyCounts = runCoreDependencies(framework, projectConfig)

  writeJsonFile(
    benchmarkOutputPath(packageName, 'core-dependency-stats.json'),
    { dependencyCounts },
  )
  console.info(`\n✓ Saved ${packageName} (Core Dependencies)`)
} catch (error) {
  console.error('Core dependency scan failed:', error)
  process.exitCode = 1
}
