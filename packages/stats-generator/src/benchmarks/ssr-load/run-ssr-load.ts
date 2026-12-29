import type { FrameworkConfig, TestConfig } from '../../types.ts'
import { getHost, getPort } from '../../app-servers/common.ts'
import { runLoadTest } from './run-load-test.ts'
import type { SSRLoadConfig } from './types.ts'
import {
  DEFAULT_SSR_LOAD_PORT,
  startSSRLoadServer,
  waitForSSRLoadServer,
} from './server.ts'

async function measureSSRLoad(url: string, config: SSRLoadConfig) {
  if (config.validateResponse) {
    const response = await fetch(url)
    try {
      if (!(await config.validateResponse(response))) {
        throw new Error(`SSR load response validation failed for ${url}`)
      }
    } finally {
      if (!response.bodyUsed) await response.body?.cancel()
    }
  }
  return runLoadTest(url, config)
}

export async function runSSRLoad(
  framework: FrameworkConfig,
  app: TestConfig,
  config: SSRLoadConfig,
  remoteUrl?: string,
) {
  if (remoteUrl) {
    const url = new URL(remoteUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('SSR_LOAD_TARGET_URL must use http or https')
    }

    url.pathname = config.path
    console.info(`Using remote server for ${framework.displayName}: ${url}`)
    await waitForSSRLoadServer(url.toString(), config.validateResponse)
    return measureSSRLoad(url.toString(), config)
  }

  const host = getHost()
  const port = getPort(DEFAULT_SSR_LOAD_PORT)
  const url = `http://${host}:${port}${config.path}`

  console.info(`Starting server for ${framework.displayName}...`)
  const killServer = await startSSRLoadServer(
    app,
    config.path,
    config.validateResponse,
  )

  try {
    console.info(`Running SSR load benchmark for ${framework.displayName}...`)
    return await measureSSRLoad(url, config)
  } finally {
    await killServer()
  }
}
