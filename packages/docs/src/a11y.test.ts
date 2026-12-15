import { strict as assert } from 'node:assert'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { extname, join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import type { AxeResults } from 'axe-core'
import { chromium, type Browser, type Page } from 'playwright'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const origin = 'http://docs.test'

const pages = globSync('**/*.html', { cwd: dist })
  .filter(
    (file) =>
      !readFileSync(join(dist, file), 'utf8').includes('http-equiv="refresh"'),
  )
  .map((file) => `/${file.replace(/index\.html$/, '')}`)
  .sort()

async function openPage(browser: Browser, path: string, theme: string) {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.route('**/*', (route) => {
    const { origin: from, pathname } = new URL(route.request().url())
    const file = join(dist, pathname, extname(pathname) ? '' : 'index.html')
    return from === origin && existsSync(file)
      ? route.fulfill({ path: file })
      : route.abort()
  })
  await page.addInitScript(
    (value) => localStorage.setItem('starlight-theme', value),
    theme,
  )
  await page.goto(`${origin}${path}`, { waitUntil: 'networkidle' })
  // Starlight makes overflowing code blocks focusable shortly after load.
  await page.waitForFunction(() =>
    [...document.querySelectorAll('pre')].every(
      (pre) => pre.scrollWidth <= pre.clientWidth || pre.tabIndex === 0,
    ),
  )
  return page
}

async function getViolations(page: Page) {
  await page.addScriptTag({ path: axePath })
  const { violations } = await page.evaluate<AxeResults>('axe.run()')
  return violations.map(({ id, help, nodes }) => ({
    id,
    help,
    targets: nodes.map(({ target }) => target.join(' ')),
  }))
}

describe('built pages have no axe violations', () => {
  let browser: Browser

  before(async () => {
    browser = await chromium.launch()
  })
  after(() => browser?.close())

  test('finds the built pages', () => {
    assert.ok(pages.length > 0, 'run `pnpm build` first')
  })

  for (const path of pages) {
    for (const theme of ['light', 'dark']) {
      test(`${path} (${theme})`, async () => {
        const page = await openPage(browser, path, theme)
        assert.deepEqual(await getViolations(page), [])
        await page.close()
      })
    }
  }
})
