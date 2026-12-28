import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { cwd, env, exit, getgid, getuid, pid } from 'node:process'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import {
  getSSRLoadPath,
  type SSRLoadMeasurementName,
} from './ssr-load-config.ts'

const RUN_SUFFIX = `${env.GITHUB_RUN_ID ?? 'local'}-${pid}`
const NETWORK_NAME = `framework-performance-ssr-load-${RUN_SUFFIX}`
const SERVER_NAME = `framework-performance-ssr-load-server-${RUN_SUFFIX}`
const LOAD_GENERATOR_NAME = `framework-performance-ssr-load-generator-${RUN_SUFFIX}`
const nodeVersion = readFileSync(
  new URL('../../../../.nvmrc', import.meta.url),
  'utf8',
).trim()
const NODE_IMAGE = `node:${nodeVersion}-bookworm-slim`

const measurementScripts = {
  ssrLoad: 'run-ssr-load.ts',
  ssrLoadRouterLinks: 'run-ssr-router-link-load.ts',
} as const satisfies Record<SSRLoadMeasurementName, string>

function runDocker(
  args: string[],
  stdio: 'ignore' | 'inherit' = 'inherit',
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { stdio })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) {
        resolve()
        return
      }

      reject(
        new Error(
          `docker ${args[0]} failed${signal ? ` with signal ${signal}` : ` with exit code ${code}`}`,
        ),
      )
    })
  })
}

async function ignoreDockerFailure(
  args: string[],
  stdio: 'ignore' | 'inherit' = 'ignore',
): Promise<void> {
  try {
    await runDocker(args, stdio)
  } catch {
    // Cleanup must not hide the benchmark result.
  }
}

export async function runSSRLoad(
  name: SSRLoadMeasurementName,
  frameworkName: string,
) {
  const { framework } = getBenchmarkContext({ project: 'app', frameworkName })
  requireMeasurements(framework, [name])
  const path = getSSRLoadPath(framework, name)
  const measurementScript = measurementScripts[name]

  const workspaceDir = env.GITHUB_WORKSPACE ?? cwd()
  const user = `${getuid?.() ?? 0}:${getgid?.() ?? 0}`
  let cleanupPromise: Promise<void> | undefined

  const cleanup = (showServerLogs = false): Promise<void> => {
    cleanupPromise ??= (async () => {
      if (showServerLogs) {
        await ignoreDockerFailure(['logs', SERVER_NAME], 'inherit')
      }
      await ignoreDockerFailure([
        'rm',
        '--force',
        LOAD_GENERATOR_NAME,
        SERVER_NAME,
      ])
      await ignoreDockerFailure(['network', 'rm', NETWORK_NAME])
    })()
    return cleanupPromise
  }

  process.once('SIGINT', () => {
    void cleanup().finally(() => exit(130))
  })
  process.once('SIGTERM', () => {
    void cleanup().finally(() => exit(143))
  })

  let succeeded = false
  try {
    await runDocker(['network', 'create', NETWORK_NAME], 'ignore')

    await runDocker([
      'run',
      '--detach',
      '--name',
      SERVER_NAME,
      '--network',
      NETWORK_NAME,
      '--cpuset-cpus',
      '0-11',
      '--user',
      user,
      '--volume',
      `${workspaceDir}:/workspace`,
      '--workdir',
      '/workspace',
      NODE_IMAGE,
      'node',
      'packages/stats-generator/src/measurements/run-ssr-load-server.ts',
      framework.name,
      path,
    ])

    await runDocker([
      'run',
      '--name',
      LOAD_GENERATOR_NAME,
      '--network',
      NETWORK_NAME,
      '--cpuset-cpus',
      '12-15',
      '--user',
      user,
      '--volume',
      `${workspaceDir}:/workspace`,
      '--workdir',
      '/workspace',
      '--env',
      'RUNNER_OVERRIDE',
      '--env',
      `SSR_LOAD_TARGET_URL=http://${SERVER_NAME}:3003${path}`,
      NODE_IMAGE,
      'node',
      `packages/stats-generator/src/measurements/${measurementScript}`,
      framework.name,
    ])
    succeeded = true
  } finally {
    await cleanup(!succeeded)
  }
}

async function main() {
  const name = process.argv[2]
  if (name !== 'ssrLoad' && name !== 'ssrLoadRouterLinks') {
    throw new Error(
      'SSR load measurement is required (ssrLoad or ssrLoadRouterLinks).',
    )
  }
  const frameworkName = process.argv[3]
  if (!frameworkName) {
    throw new Error('Framework name is required (e.g. astro).')
  }
  await runSSRLoad(name, frameworkName)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
