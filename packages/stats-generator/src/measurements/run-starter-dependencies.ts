import { runStarterDependencies } from '../benchmarks/starter-dependencies/run-starter-dependencies.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'

try {
  const { packageName, framework } = getBenchmarkContext({ project: 'starter' })
  requireMeasurements(framework, ['dependencyCounts'])

  const dependencyCounts = await runStarterDependencies(packageName)

  writeJsonFile(
    benchmarkOutputPath(packageName, 'starter-dependency-stats.json'),
    {
      dependencyCounts,
    },
  )
  console.info(`\n✓ Saved ${packageName} (Starter Dependencies)`)
} catch (error) {
  console.error('Starter dependency scan failed:', error)
  process.exitCode = 1
}
