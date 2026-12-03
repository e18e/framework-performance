import { runCoreDependencies } from '../benchmarks/core-dependencies/run-core-dependencies.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'

function main() {
  const { packageName, framework } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['dependencyCounts'])
  const dependencyCounts = runCoreDependencies(packageName, framework)

  writeJsonFile(
    benchmarkOutputPath(packageName, 'core-dependency-stats.json'),
    { dependencyCounts },
  )
}

try {
  main()
} catch (error) {
  console.error('Core dependency scan failed:', error)
  process.exit(1)
}
