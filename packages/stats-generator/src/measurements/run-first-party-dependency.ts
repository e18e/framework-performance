import { runFirstPartyDependencies } from '../benchmarks/first-party-dependencies/run-first-party-dependencies.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'

try {
  const { packageName, framework } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['dependencyCounts'])

  const dependencyCounts = runFirstPartyDependencies(packageName)

  writeJsonFile(
    benchmarkOutputPath(packageName, 'first-party-dependency-stats.json'),
    { dependencyCounts },
  )
  console.info(`\n✓ Saved ${packageName} (First-Party Dependencies)`)
} catch (error) {
  console.error('First-party dependency scan failed:', error)
  process.exitCode = 1
}
