import {
  readBenchmarkResult,
  resultPath,
  saveBenchmarkResult,
} from '@framework-performance/results/storage'
import {
  BenchmarkResultSchema,
  type BenchmarkResult,
} from '@framework-performance/results/benchmark-schemas'
import { withSummaryVariance } from '@framework-performance/results/comparison'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { getSSRLoadPath } from '../measurements/ssr-load-config.ts'
import { join } from 'node:path'
import { ciFrameworks } from './ci-frameworks.ts'
import { appendFileSync, existsSync, globSync } from 'node:fs'
import { readJsonFile } from '../utils/files.ts'
import type { FrameworkConfig } from '../types.ts'

function readArtifact<T = Record<string, unknown>>(file: string) {
  const artifact = readJsonFile<T>(file)
  if (artifact === null) throw new Error(`Invalid artifact: ${file}`)
  return artifact
}

export async function processCIStats(
  artifactsDir: string,
  {
    validateOnly = false,
    frameworks = ciFrameworks(),
  }: {
    validateOnly?: boolean
    frameworks?: FrameworkConfig[]
  } = {},
) {
  const results = new Map<string, BenchmarkResult>()

  for (const framework of frameworks) {
    const previous = readBenchmarkResult(framework.name)
    const fresh: Record<string, unknown> = {}
    const dependencyCounts: Record<string, unknown> = {}
    const preparedFile = join('prepared-results', `${framework.name}.json`)
    const prepared = readArtifact<Omit<BenchmarkResult, 'configuration'>>(
      join(artifactsDir, preparedFile),
    )
    if (prepared.framework !== framework.name)
      throw new Error(
        `Expected ${framework.name} in ${preparedFile}, got ${prepared.framework}`,
      )

    for (const file of globSync(`*-stats-${framework.name}/*.json`, {
      cwd: artifactsDir,
    })) {
      const {
        frameworkVersion,
        dependencyCounts: counts,
        ...measurements
      } = readArtifact(join(artifactsDir, file))
      if (
        frameworkVersion !== undefined &&
        frameworkVersion !== prepared.frameworkVersion
      )
        throw new Error(
          `Framework version mismatch in ${file}: expected ${prepared.frameworkVersion}, got ${frameworkVersion}`,
        )
      Object.assign(fresh, measurements)
      Object.assign(dependencyCounts, counts)
    }
    if (
      framework.measurements.includes('dependencyCounts') &&
      Object.keys(dependencyCounts).length
    ) {
      fresh.dependencyCounts = {
        ...dependencyCounts,
        name: 'dependencyCount',
        project: 'starter',
      }
    }
    for (const key of framework.measurements) {
      if (!Object.hasOwn(fresh, key))
        throw new Error(`Missing ${key} for ${framework.name}`)
    }

    const { plainLinksPath: _plainLinksPath, ...ssrLoad } =
      measurementsConfig.ssrLoad
    const configuration = {
      ...measurementsConfig,
      ssrLoad: {
        ...ssrLoad,
        path: getSSRLoadPath(framework, 'ssrLoad'),
      },
    }
    const result = withSummaryVariance(
      { ...prepared, ...fresh, configuration },
      previous,
      Object.keys(fresh),
    )
    results.set(framework.name, BenchmarkResultSchema.parse(result))
  }

  if (!validateOnly) {
    const hasNewVersion = [...results.values()].some(
      ({ framework, frameworkVersion }) =>
        !existsSync(resultPath(framework, frameworkVersion)),
    )
    for (const result of results.values()) saveBenchmarkResult(result)
    if (process.env.GITHUB_OUTPUT) {
      appendFileSync(process.env.GITHUB_OUTPUT, `newVersion=${hasNewVersion}\n`)
    }
  }
  console.info(
    validateOnly ? 'All CI stats are valid' : 'Saved benchmark results',
  )
  return results
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  processCIStats(args.find((arg) => !arg.startsWith('--')) ?? 'artifacts', {
    validateOnly: args.includes('--validate-only'),
  }).catch((error) => {
    console.error('Failed to process CI stats:', error)
    process.exitCode = 1
  })
}
