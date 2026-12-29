import type { FrameworkConfig } from '../../types.ts'
import { runLoadTest } from './run-load-test.ts'
import type { SSRLoadConfig } from './types.ts'
import { waitForSSRLoadServer } from './server.ts'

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
  config: SSRLoadConfig,
  remoteUrl: string | undefined,
) {
  if (!remoteUrl) {
    throw new Error('SSR_LOAD_TARGET_URL is required')
  }

  const url = new URL(remoteUrl)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('SSR_LOAD_TARGET_URL must use http or https')
  }

  url.pathname = config.path
  console.info(`Using remote server for ${framework.displayName}: ${url}`)
  await waitForSSRLoadServer(url.toString(), config.validateResponse)
  return measureSSRLoad(url.toString(), config)
}
