import { readFileSync } from 'node:fs'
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

  if (process.stdin.isTTY) {
    throw new Error(
      'Provide the starter’s e18e analyze --json report on stdin.',
    )
  }
  const report = JSON.parse(readFileSync(0, 'utf8'))
  const dependencyCounts = await runStarterDependencies(packageName, report)

  writeJsonFile(benchmarkOutputPath(packageName, 'e18e-stats.json'), {
    dependencyCounts,
  })
  console.info(`\n✓ Saved ${packageName} (Starter Dependencies)`)
} catch (error) {
  console.error('Starter dependency scan failed:', error)
  process.exitCode = 1
}
