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

export function startSSRLoadServer(app: TestConfig, path: string) {
  return startBenchmarkServer(app, {
    host: getHost(),
    port: getPort(DEFAULT_SSR_LOAD_PORT),
    readinessPath: path,
    readiness: { headers },
  })
}
