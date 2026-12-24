import type { Page } from 'puppeteer-core'
import { warmUpServer } from '../../app-servers/server-warmup.ts'

export interface InteractionScenario {
  warmUp(url: string): Promise<void>
  waitForReady(page: Page): Promise<void>
  interact(page: Page): Promise<void>
  waitForCompletion(page: Page): Promise<void>
}

export interface LighthouseConfig {
  runs: number
  path: string
  scenario: InteractionScenario
}

export const interactionScenarios = {
  'first-row-detail-navigation'(rendering: 'csr' | 'ssr'): InteractionScenario {
    return {
      async warmUp(url) {
        if (rendering === 'ssr') {
          console.info(
            '  Warming the server list and detail pages before measurements...',
          )
          await warmUpServer([url, `${url}/${crypto.randomUUID()}`])
        } else {
          console.info('  Warming the server list page before measurements...')
          await warmUpServer([url])
        }
      },
      async waitForReady(page) {
        await page.waitForSelector('table tbody tr', { timeout: 15_000 })
      },
      async interact(page) {
        await page.click('table tbody tr:first-child a')
      },
      async waitForCompletion(page) {
        await page.waitForSelector('#detail-id', { timeout: 15_000 })
      },
    }
  },
}
