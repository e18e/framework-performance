import type { TestConfig } from '../../types.ts'
import {
  startBenchmarkServer,
  waitForBenchmarkServer,
} from '../../app-servers/benchmark-server.ts'
import { getHost, getPort } from '../../app-servers/common.ts'

export const DEFAULT_SSR_LOAD_PORT = 3003

const headers = { Accept: 'text/html,application/xhtml+xml' }

export function waitForSSRLoadServer(url: string) {
  return waitForBenchmarkServer(url, AbortSignal.timeout(30_000), { headers })
}

export async function startSSRLoadServer(app: TestConfig, path: string) {
  if (!app.serveScript) {
    throw new Error(`Serve script is not configured for ${app.package}`)
  }

  return startBenchmarkServer(
    { package: app.package, serveScript: app.serveScript },
    {
      host: getHost(),
      port: getPort(DEFAULT_SSR_LOAD_PORT),
      readinessPath: path,
      readiness: { headers },
    },
  )
}
