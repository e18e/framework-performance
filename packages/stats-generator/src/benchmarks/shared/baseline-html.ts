import type { TableEntry } from '../../../../testdata/src/ssr.ts'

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
