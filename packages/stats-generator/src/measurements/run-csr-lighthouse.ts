import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runCSRLighthouse } from '../benchmarks/csr-lighthouse/run-csr-lighthouse.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['csrLighthouse'])

  const csrLighthouse = await runCSRLighthouse(
    framework,
    projectConfig,
    measurementsConfig.csrLighthouse,
  )

  writeJsonFile(benchmarkOutputPath(packageName, 'csrLighthouse-stats.json'), {
    frameworkVersion,
    csrLighthouse,
  })

  console.info(`\n✓ Saved ${packageName} v${frameworkVersion} (CSR Lighthouse)`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
