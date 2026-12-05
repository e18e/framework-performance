import { readFile } from 'node:fs/promises'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { testData, type TableEntry } from '../../../../testdata/src/ssr.ts'

export function renderSSRThroughputHtml(entries: TableEntry[]): string {
  const rows = entries
    .map((entry) => `<tr><td>${entry.id}</td><td>${entry.name}</td></tr>`)
    .join('')

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Baseline HTML SSR Throughput</title></head><body><table><tbody>${rows}</tbody></table></body></html>`
}

export function renderBaselineHtml(entries: TableEntry[]): string {
  const rows = entries
    .map(
      (entry) =>
        `<tr><td>${entry.id}</td><td>${entry.name}</td><td><a href="/server-side-rendered/${entry.id}">View →</a></td></tr>`,
    )
    .join('')

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Baseline HTML</title></head><body><table><tbody>${rows}</tbody></table></body></html>`
}

const initialLoadCards = [
  {
    number: '01',
    title: 'Cleanup',
    text: 'Remove unnecessary dependencies and simplify your code to build a leaner foundation.',
    href: 'https://e18e.dev/learn/cleanup.html',
  },
  {
    number: '02',
    title: 'Speedup',
    text: 'Find performance bottlenecks and make the tools you use every day run faster.',
    href: 'https://e18e.dev/learn/speedup.html',
  },
  {
    number: '03',
    title: 'Levelup',
    text: 'Improve your tooling and adopt better practices for a healthier JavaScript ecosystem.',
    href: 'https://e18e.dev/learn/levelup.html',
  },
]

/** The same three-card page as the framework apps, with the shared stylesheet inlined. */
export function renderInitialLoadHtml(css: string): string {
  const cards = initialLoadCards
    .map(
      ({ number, title, text, href }) =>
        `<li class="performance-card"><span class="performance-number" aria-hidden="true">${number}</span><h2>${title}</h2><p>${text}</p><a href="${href}">Explore ${title}<span aria-hidden="true">↗</span></a></li>`,
    )
    .join('')

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ecosystem Performance</title><style>${css}</style></head><body><main class="performance-page"><div class="performance-content"><p class="performance-eyebrow">Ecosystem Performance</p><h1>Small steps. Faster experiences.</h1><p class="performance-intro">A healthier JavaScript ecosystem starts with the essentials. Explore three ways to make your projects lighter, faster, and easier to maintain.</p><ul class="performance-cards">${cards}</ul></div></main></body></html>`
}

export function renderBaselineDetailHtml(id: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Baseline HTML Detail</title></head><body><p id="detail-id">${id}</p></body></html>`
}

let initialLoadCss: Promise<string> | undefined

function readInitialLoadCss() {
  initialLoadCss ??= readFile(
    new URL('../../../../testdata/src/initial-load.css', import.meta.url),
    'utf-8',
  )
  return initialLoadCss
}

export interface BaselineHtmlResponse {
  status: number
  contentType: string
  body: string
}

function html(body: string): BaselineHtmlResponse {
  return { status: 200, contentType: 'text/html; charset=utf-8', body }
}

/**
 * Pages served by the HTML Baseline app, keyed by the path each measurement
 * requests. Enabling another measurement for the baseline means adding its
 * path here.
 */
const baselineRoutes = new Map<string, () => Promise<BaselineHtmlResponse>>([
  [
    measurementsConfig.ssrLoad.path,
    async () => html(renderBaselineHtml(await testData())),
  ],
  [
    measurementsConfig.ssrInitialLoad.path,
    async () => html(renderInitialLoadHtml(await readInitialLoadCss())),
  ],
])

// The row links on the SSR table lead to /server-side-rendered/<uuid>.
const detailPath = new RegExp(
  `^${measurementsConfig.ssrLighthouse.path}/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$`,
  'i',
)

export async function respondBaselineHtml(
  url: string,
): Promise<BaselineHtmlResponse> {
  const { pathname } = new URL(url, 'http://localhost')
  const route = baselineRoutes.get(pathname)
  if (route) return route()

  const detailId = pathname.match(detailPath)?.[1]
  if (detailId) return html(renderBaselineDetailHtml(detailId))

  return {
    status: 404,
    contentType: 'text/plain; charset=utf-8',
    body: 'Not Found',
  }
}
