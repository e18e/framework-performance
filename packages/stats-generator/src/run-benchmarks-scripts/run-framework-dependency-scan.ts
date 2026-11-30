import { runFrameworkDependencies } from '../benchmarks/framework-dependencies/run-framework-dependencies.ts'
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
  const dependencyCounts = runFrameworkDependencies(packageName, framework)

  writeJsonFile(
    benchmarkOutputPath(packageName, 'framework-dependency-stats.json'),
    { dependencyCounts },
  )
}

try {
  main()
} catch (error) {
  console.error('Framework dependency scan failed:', error)
  process.exit(1)
}
