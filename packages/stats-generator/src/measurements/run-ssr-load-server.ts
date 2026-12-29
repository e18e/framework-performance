import { getSSRLoadPath } from './ssr-load-config.ts'
import {
  DEFAULT_SSR_LOAD_PORT,
  startSSRLoadServer,
} from '../benchmarks/ssr-load/server.ts'
import { validateSSRLoadTableResponse } from '../benchmarks/ssr-load/verify-table.ts'
import { getHost, getPort } from '../app-servers/common.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'

async function main() {
  const { packageName, framework, projectConfig } = getBenchmarkContext({
    project: 'app',
  })
  requireMeasurements(framework, ['ssrLoad', 'ssrLoadRouterLinks'])

  const host = getHost('0.0.0.0')
  process.env.HOST = host
  const port = getPort(DEFAULT_SSR_LOAD_PORT)
  process.env.PORT = String(port)

  console.info(`Starting SSR load server for ${packageName}...`)
  const path = process.argv[3] ?? getSSRLoadPath(framework, 'ssrLoad')
  const stopServer = await startSSRLoadServer(
    projectConfig,
    path,
    validateSSRLoadTableResponse,
  )
  console.info(`SSR load server is ready on http://${host}:${port}${path}`)

  try {
    await new Promise<void>((resolve) => {
      process.once('SIGINT', () => resolve())
      process.once('SIGTERM', () => resolve())
    })
  } finally {
    await stopServer()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
