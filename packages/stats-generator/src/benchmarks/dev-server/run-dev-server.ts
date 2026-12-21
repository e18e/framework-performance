import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { copyTrackedProject, installDependencies } from '../../utils/project.ts'
import { packagesDir } from '../../utils/paths.ts'
import {
  advertisedPorts,
  isPortListening,
  spawnDevServer,
  waitForHttpOk,
  waitForPortFree,
  type DevServerHandle,
} from './dev-server.ts'
import { createDevServerStats } from './dev-server-statistics.ts'

import type { TestConfig } from '../../types.ts'

const READY_TIMEOUT_MS = 120_000
const PORT_FREE_TIMEOUT_MS = 10_000
const OUTPUT_TAIL_LINES = 50

let activeServer: DevServerHandle | null = null

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await activeServer?.stop()
    process.exit(130)
  })
}

async function measureStartTime(
  projectDir: string,
  port: number,
): Promise<number> {
  if (await isPortListening(port)) {
    throw new Error(
      `Port ${port} is already in use; the dev server would start elsewhere and the measurement would be wrong`,
    )
  }

  const outputTail: string[] = []
  const server = spawnDevServer(projectDir, (text) => {
    outputTail.push(...text.split('\n').filter((line) => line.trim()))
    outputTail.splice(0, Math.max(0, outputTail.length - OUTPUT_TAIL_LINES))
  })
  activeServer = server

  const abort = new AbortController()
  const exitedEarly = server.exited.then(({ code, signal }) => {
    abort.abort()
    throw new Error(
      `Dev server exited before returning 200 (code=${code}, signal=${signal})`,
    )
  })
  exitedEarly.catch(() => {})

  try {
    const { elapsedMs } = await Promise.race([
      waitForHttpOk(server.startedAt, {
        port,
        timeoutMs: READY_TIMEOUT_MS,
        signal: abort.signal,
      }),
      exitedEarly,
    ])
    return Math.round(elapsedMs)
  } catch (error) {
    const seen = advertisedPorts(outputTail.join('\n')).filter(
      (p) => p !== port,
    )
    const hint =
      seen.length > 0
        ? `\nThe server advertised port ${seen.join(', ')} but devServerPort is ${port}.`
        : ''
    throw new Error(
      `${(error as Error).message}${hint}\nLast output:\n${outputTail.join('\n')}`,
    )
  } finally {
    abort.abort()
    await server.stop()
    activeServer = null
    await waitForPortFree(port, PORT_FREE_TIMEOUT_MS)
  }
}

export async function runDevServer(projectConfig: TestConfig, runs: number) {
  const packageName = projectConfig.package
  const port = projectConfig.devServerPort
  if (port === undefined) {
    throw new Error(
      `${packageName} has no devServerPort in packages/results/src/frameworks-config.ts`,
    )
  }

  const packageDir = join(packagesDir, packageName)
  const tempDir = join(
    tmpdir(),
    `framework-dev-server-benchmark-${packageName}-${Date.now()}`,
  )
  const storeDir = join(tempDir, 'store')
  const cacheDir = join(tempDir, 'cache')

  const startTimesMs: number[] = []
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
      startTimesMs.push(await measureStartTime(projectDir, port))

      previousRunDir = runDir
    }

    return createDevServerStats(startTimesMs)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}
