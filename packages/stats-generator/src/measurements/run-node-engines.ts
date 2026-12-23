import { MinimumNodeVersionBenchmark } from '@framework-performance/results/benchmark-schemas'
import { runNodeEngines } from '../benchmarks/node-engines/run-node-engines.ts'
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
  requireMeasurements(framework, ['minimumNodeVersion'])
  const stats = runNodeEngines(packageName, framework)

  const outputPath = benchmarkOutputPath(packageName, 'node-engines-stats.json')
  writeJsonFile(outputPath, {
    minimumNodeVersion: MinimumNodeVersionBenchmark.parse({
      name: 'minimumNodeVersion',
      project: 'starter',
      nodeVersion: stats.minimumNodeVersion,
      imposedBy: stats.imposedBy,
    }),
  })
  console.info(`\n✓ Saved Node engines stats to ${outputPath}`)
} catch (error) {
  console.error('Node engines scan failed:', error)
  process.exitCode = 1
}
