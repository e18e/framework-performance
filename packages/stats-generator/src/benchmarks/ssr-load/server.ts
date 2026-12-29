import type { TestConfig } from '../../types.ts'
import {
  startBenchmarkServer,
  waitForBenchmarkServer,
  type ResponseValidator,
} from '../../app-servers/benchmark-server.ts'
import { getHost, getPort } from '../../app-servers/common.ts'

export const DEFAULT_SSR_LOAD_PORT = 3003

const headers = { Accept: 'text/html,application/xhtml+xml' }

export function waitForSSRLoadServer(
  url: string,
  validateResponse?: ResponseValidator,
) {
  return waitForBenchmarkServer(url, AbortSignal.timeout(30_000), {
    headers,
    isReady: validateResponse,
  })
}

export async function startSSRLoadServer(
  app: TestConfig,
  path: string,
  validateResponse?: ResponseValidator,
) {
  if (!app.serveScript) {
    throw new Error(`Serve script is not configured for ${app.package}`)
  }

  return startBenchmarkServer(
    { package: app.package, serveScript: app.serveScript },
    {
      host: getHost(),
      port: getPort(DEFAULT_SSR_LOAD_PORT),
      readinessPath: path,
      readiness: { headers, isReady: validateResponse },
    },
  )
}
