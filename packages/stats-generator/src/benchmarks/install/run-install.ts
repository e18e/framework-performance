import {
  DependencyCountBenchmark,
  InstallBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import { summarizeMetric } from '../shared/sample-statistics.ts'
import { cpSync, mkdirSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { tmpdir } from 'node:os'
import { installDependencies } from '../../utils/project.ts'
import { packagesDir } from '../../utils/paths.ts'
import { getDirectorySize } from '../../utils/files.ts'

function copyFreshProject(sourceDir: string, runDir: string): string {
  const projectDir = join(runDir, 'project')
  mkdirSync(runDir, { recursive: true })
  cpSync(sourceDir, projectDir, {
    recursive: true,
    filter: (sourcePath) => basename(sourcePath) !== 'node_modules',
  })
  return projectDir
}

function measureInstallTime(
  cwd: string,
  storeDir: string,
  cacheDir: string,
): number {
  const start = performance.now()
  installDependencies(cwd, storeDir, cacheDir)
  const end = performance.now()

  return Math.round(end - start)
}

export function runInstall(packageName: string, runFrequency: number) {
  const sourceDir = join(packagesDir, packageName)
  const tempDir = join(
    tmpdir(),
    `framework-benchmark-${packageName}-${Date.now()}`,
  )

  try {
    const iterations: {
      duration: number
    }[] = []
    let finalProjectDir = ''
    let previousRunDir = ''

    for (let i = 1; i <= runFrequency; i++) {
      if (previousRunDir) {
        rmSync(previousRunDir, { recursive: true, force: true })
      }

      const runDir = join(tempDir, `run-${i}`)
      const projectDir = copyFreshProject(sourceDir, runDir)
      const storeDir = join(runDir, 'store')
      const cacheDir = join(runDir, 'cache')

      const time = measureInstallTime(projectDir, storeDir, cacheDir)
      iterations.push({
        duration: time,
      })

      finalProjectDir = projectDir
      previousRunDir = runDir
    }

    const nodeModulesPath = join(finalProjectDir, 'node_modules')
    const nodeModulesSize = getDirectorySize(nodeModulesPath)

    const installDuration = InstallBenchmark.parse({
      name: 'install',
      project: 'starter',
      iterations: {
        runs: iterations.length,
        iterations: iterations.map(({ duration }) => ({
          duration: { value: duration, unit: 'ms' },
        })),
      },
      duration: summarizeMetric(iterations.map((run) => run.duration)),
    })

    return {
      installDuration,
      starterNodeModuleSize:
        DependencyCountBenchmark.shape.starterNodeModuleSize.parse({
          value: nodeModulesSize,
          unit: 'bytes',
        }),
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}
