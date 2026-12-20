import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runInstall } from '../benchmarks/install/run-install.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import { writeJsonFile } from '../utils/files.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'

async function main() {
  const { packageName, framework } = getBenchmarkContext({
    project: 'starter',
  })
  requireMeasurements(framework, ['installDuration', 'dependencyCounts'])

  const { runs } = measurementsConfig.install
  console.info(
    `Running install benchmark for ${framework.displayName} (${runs} runs)...`,
  )
  const { installDuration, starterNodeModuleSize } = runInstall(
    packageName,
    runs,
  )

  writeJsonFile(benchmarkOutputPath(packageName, 'install-stats.json'), {
    installDuration,
    dependencyCounts: { starterNodeModuleSize },
  })
  console.info(`✓ Saved ${packageName} (Install)`)
}

main().catch((error) => {
  console.error('Install benchmark failed:', error)
  process.exit(1)
})
