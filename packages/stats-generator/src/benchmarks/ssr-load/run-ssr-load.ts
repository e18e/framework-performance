import type { FrameworkConfig, TestConfig } from '../../types.ts'
import { getHost, getPort } from '../../app-servers/common.ts'
import { runLoadTest } from './run-load-test.ts'
import type { SSRLoadConfig } from './types.ts'
import {
  DEFAULT_SSR_LOAD_PORT,
  startSSRLoadServer,
  waitForSSRLoadServer,
} from './server.ts'
import { verifySSRLoadTable } from './verify-table.ts'

async function measureSSRLoad(url: string, config: SSRLoadConfig) {
  verifySSRLoadTable(await (await fetch(url)).text())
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
    await waitForSSRLoadServer(url.toString())
    return measureSSRLoad(url.toString(), config)
  }

  const host = getHost()
  const port = getPort(DEFAULT_SSR_LOAD_PORT)
  const url = `http://${host}:${port}${config.path}`

  console.info(`Starting server for ${framework.displayName}...`)
  const killServer = await startSSRLoadServer(app, config.path)

  try {
    console.info(`Running SSR load benchmark for ${framework.displayName}...`)
    return await measureSSRLoad(url, config)
  } finally {
    await killServer()
  }
}
