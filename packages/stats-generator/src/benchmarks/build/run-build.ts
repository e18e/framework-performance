import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { copyTrackedProject, installDependencies } from '../../utils/project.ts'
import { packagesDir } from '../../utils/paths.ts'
import { createBuildStats } from './build-statistics.ts'

import type { TestConfig } from '../../types.ts'

function measureBuildTime(cwd: string, buildScript: string): number {
  const start = performance.now()
  execFileSync('pnpm', [buildScript], {
    cwd,
    encoding: 'utf-8',
    stdio: 'inherit',
  })
  const end = performance.now()
  return Math.round(end - start)
}

function getBuildOutputPath(
  projectDir: string,
  buildOutputDir: string,
): string {
  const buildOutputPath = resolve(projectDir, buildOutputDir)
  const relativeBuildOutputPath = relative(projectDir, buildOutputPath)

  if (
    !relativeBuildOutputPath ||
    relativeBuildOutputPath === '..' ||
    relativeBuildOutputPath.startsWith(`..${sep}`) ||
    isAbsolute(relativeBuildOutputPath)
  ) {
    throw new Error(
      `Build output directory must be inside the project: ${buildOutputDir}`,
    )
  }

  return buildOutputPath
}

export function runBuild(projectConfig: TestConfig, runs: number) {
  const packageName = projectConfig.package
  const packageDir = join(packagesDir, packageName)
  const tempDir = join(
    tmpdir(),
    `framework-build-benchmark-${packageName}-${Date.now()}`,
  )
  const storeDir = join(tempDir, 'store')
  const cacheDir = join(tempDir, 'cache')

  const coldBuildTimesMs: number[] = []
  const warmBuildTimesMs: number[] = []
  let finalProjectDir = ''
  let previousRunDir = ''

  try {
    for (let i = 1; i <= runs; i++) {
      if (previousRunDir) {
        rmSync(previousRunDir, { recursive: true, force: true })
      }

      const runDir = join(tempDir, `run-${i}`)
      const projectDir = join(runDir, 'project')
      copyTrackedProject(packageDir, projectDir)

      installDependencies(projectDir, storeDir, cacheDir)

      coldBuildTimesMs.push(
        measureBuildTime(projectDir, projectConfig.buildScript),
      )
      warmBuildTimesMs.push(
        measureBuildTime(projectDir, projectConfig.buildScript),
      )

      finalProjectDir = projectDir
      previousRunDir = runDir
    }

    const finalBuildOutputPath = getBuildOutputPath(
      finalProjectDir,
      projectConfig.buildOutputDir,
    )
    const buildOutputPath = getBuildOutputPath(
      packageDir,
      projectConfig.buildOutputDir,
    )
    rmSync(buildOutputPath, { recursive: true, force: true })
    cpSync(finalBuildOutputPath, buildOutputPath, { recursive: true })

    return createBuildStats(coldBuildTimesMs, warmBuildTimesMs)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}
