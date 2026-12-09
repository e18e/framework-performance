/**
 * Regenerates the 1200x630 social preview images in `public/og/` from the
 * built site's chart data. Run `pnpm build` first, then `pnpm og`.
 *
 * Text uses the Inter files in `scripts/fonts/` rather than system fonts, so
 * the output is the same on every machine, including CI.
 */
import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  frameworkBrands,
  getBrandByDisplayName,
} from '../src/lib/framework-logos.ts'

const docsDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const distDir = join(docsDir, 'dist')
const publicDir = join(docsDir, 'public')
const contentDir = join(docsDir, 'src/content/docs')
const outDir = join(publicDir, 'og')

const W = 1200
const H = 630
const PAD = 64
// Starlight's dark theme greys and the gray chart colours.
const C = {
  bg: '#17181c',
  panel: '#23262f',
  grid: '#353841',
  muted: '#888b96',
  text: '#c2c4ca',
  white: '#ffffff',
  bar: '#888c96',
  barHi: '#c1c3c8',
}
const STRIPE = ['#ec8f5e', '#f2ca60', '#bece57', '#7bb560']
const FONT = 'Inter'
const fontDir = join(docsDir, 'scripts/fonts')
const fontFiles = readdirSync(fontDir)
  .filter((f) => f.endsWith('.ttf'))
  .map((f) => join(fontDir, f))

type Format = 'mb' | 'ms' | 's' | 'kb' | undefined
interface Point {
  name: string
  value: number
}
interface ChartPayload {
  id: string
  view?: string
  title?: string
  valueFormat?: Format
  data: { name: string; value: number | null }[]
}

const esc = (s: string | number) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

function svgImage(file: string, x: number, y: number, size: number) {
  const data = readFileSync(file).toString('base64')
  return `<image href="data:image/svg+xml;base64,${data}" x="${x}" y="${y}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
}

function logo(name: string, x: number, y: number, size: number) {
  // Impact sections use short names like "Solid" and "TanStack".
  const brand =
    getBrandByDisplayName(name) ?? frameworkBrands[name.toLowerCase()]
  return brand ? svgImage(join(publicDir, brand.logo.dark), x, y, size) : ''
}

function wrap(text: string, maxChars: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    if (line && `${line} ${word}`.length > maxChars) {
      lines.push(line)
      line = word
    } else {
      line = line ? `${line} ${word}` : word
    }
  }
  if (line) lines.push(line)
  return lines
}

function frame(options: {
  title: string
  description: string
  titleLogo?: string
  body: string
}) {
  const { title, description, titleLogo, body } = options
  const titleX = titleLogo ? PAD + 76 : PAD
  const desc = wrap(description, 68)
    .slice(0, 2)
    .map(
      (l, i) =>
        `<text x="${PAD}" y="${232 + i * 34}" font-size="26" fill="${C.muted}">${esc(l)}</text>`,
    )
    .join('')
  const stripeW = W / STRIPE.length
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  ${svgImage(join(docsDir, 'src/assets/e18e.svg'), PAD - 4, 44, 44)}
  <text x="${PAD + 50}" y="75" font-size="24" font-weight="500" fill="${C.text}">Framework Performance</text>
  <text x="${W - PAD}" y="75" font-size="22" fill="${C.muted}" text-anchor="end">frameworks.e18e.dev</text>
  ${titleLogo ? logo(titleLogo, PAD, 128, 60) : ''}
  <text x="${titleX}" y="180" font-size="64" font-weight="700" fill="${C.white}">${esc(title)}</text>
  ${desc}
  ${body}
  ${STRIPE.map((c, i) => `<rect x="${i * stripeW}" y="${H - 8}" width="${stripeW}" height="8" fill="${c}"/>`).join('')}
</svg>`
}

function fmt(value: number, format: Format) {
  const r =
    value >= 100
      ? Math.round(value)
      : value >= 10
        ? value.toFixed(0)
        : value.toFixed(1)
  switch (format) {
    case 'mb':
      return `${r} MB`
    case 'ms':
      return `${r} ms`
    case 's':
      return `${value.toFixed(2)} s`
    case 'kb':
      return `${r} KB`
    default:
      return String(r)
  }
}

function barChart(label: string, data: Point[], format: Format) {
  const top = 350
  const base = 532
  const slot = (W - PAD * 2) / data.length
  const barW = Math.min(64, slot * 0.56)
  const max = Math.max(...data.map((d) => d.value))
  const logoSize = 34
  const parts = [
    `<text x="${PAD}" y="${top - 24}" font-size="20" font-weight="500" fill="${C.text}">${esc(label)}</text>`,
    `<line x1="${PAD}" x2="${W - PAD}" y1="${base}" y2="${base}" stroke="${C.grid}" stroke-width="2"/>`,
  ]
  data.forEach((d, i) => {
    const cx = PAD + slot * (i + 0.5)
    const h = Math.max(3, ((base - top - 30) * d.value) / max)
    parts.push(
      `<rect x="${cx - barW / 2}" y="${base - h}" width="${barW}" height="${h}" rx="4" fill="${C.bar}"/>`,
      `<text x="${cx}" y="${base - h - 10}" font-size="17" fill="${C.text}" text-anchor="middle">${esc(fmt(d.value, format))}</text>`,
      logo(d.name, cx - logoSize / 2, base + 14, logoSize) ||
        `<text x="${cx}" y="${base + 38}" font-size="16" fill="${C.muted}" text-anchor="middle">${esc(d.name)}</text>`,
    )
  })
  return parts.join('\n')
}

function lineChart(label: string, data: Point[], format: Format) {
  const top = 350
  const base = 560
  const floor = base - 34
  const x0 = PAD + 8
  const x1 = W - PAD - 8
  const values = data.map((d) => d.value)
  let min = Math.min(...values)
  let max = Math.max(...values)
  const span = max - min || max || 1
  min = Math.max(0, min - span * 0.25)
  max = max + span * 0.25
  const step = data.length > 1 ? (x1 - x0) / (data.length - 1) : 0
  const pts = data.map((d, i): [number, number] => [
    data.length > 1 ? x0 + step * i : (x0 + x1) / 2,
    floor - ((floor - top) * (d.value - min)) / (max - min),
  ])
  const first = pts[0]!
  const last = pts.at(-1)!
  const path = pts
    .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join('')
  const area = `${path}L${last[0]},${floor}L${first[0]},${floor}Z`
  const parts = [
    `<defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C.bar}" stop-opacity="0.22"/><stop offset="0.8" stop-color="${C.bar}" stop-opacity="0"/></linearGradient></defs>`,
    `<text x="${PAD}" y="${top - 24}" font-size="20" font-weight="500" fill="${C.text}">${esc(label)}</text>`,
    ...[0, 1, 2].map((i) => {
      const y = top + ((floor - top) * i) / 2
      return `<line x1="${PAD}" x2="${W - PAD}" y1="${y}" y2="${y}" stroke="${C.grid}" stroke-width="1.5" stroke-dasharray="${i === 2 ? '' : '3 6'}"/>`
    }),
    `<path d="${area}" fill="url(#g)"/>`,
    `<path d="${path}" fill="none" stroke="${C.bar}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`,
  ]
  // Label about ten versions along the axis, always including the latest.
  const labelEvery = Math.ceil(data.length / 10)
  pts.forEach(([x, y], i) => {
    const isLast = i === pts.length - 1
    parts.push(
      `<circle cx="${x}" cy="${y}" r="${isLast ? 8 : 5}" fill="${C.bg}" stroke="${isLast ? C.barHi : C.bar}" stroke-width="4"/>`,
    )
    if ((i % labelEvery === 0 && i < data.length - labelEvery) || isLast) {
      const anchor =
        data.length === 1
          ? 'middle'
          : i === 0
            ? 'start'
            : isLast
              ? 'end'
              : 'middle'
      const lx = anchor === 'start' ? x - 8 : anchor === 'end' ? x + 8 : x
      parts.push(
        `<text x="${lx}" y="${base}" font-size="17" fill="${C.muted}" text-anchor="${anchor}">${esc(data[i]!.name)}</text>`,
      )
    }
  })
  parts.push(
    `<text x="${last[0]}" y="${last[1] - 20}" font-size="20" font-weight="700" fill="${C.white}" text-anchor="end">${esc(fmt(data.at(-1)!.value, format))}</text>`,
  )
  return parts.join('\n')
}

/** A lollipop per framework, rising to its Baseline year. */
function yearChart(label: string, data: Point[]) {
  const top = 350
  const base = 532
  const slot = (W - PAD * 2) / data.length
  const min = Math.min(...data.map((d) => d.value)) - 1
  const max = Math.max(...data.map((d) => d.value))
  const logoSize = 34
  const parts = [
    `<text x="${PAD}" y="${top - 24}" font-size="20" font-weight="500" fill="${C.text}">${esc(label)}</text>`,
    `<line x1="${PAD}" x2="${W - PAD}" y1="${base}" y2="${base}" stroke="${C.grid}" stroke-width="2"/>`,
  ]
  data.forEach((d, i) => {
    const cx = PAD + slot * (i + 0.5)
    const y = base - ((base - top - 30) * (d.value - min)) / (max - min)
    parts.push(
      `<line x1="${cx}" x2="${cx}" y1="${base}" y2="${y}" stroke="${C.bar}" stroke-opacity="0.4" stroke-width="3"/>`,
      `<circle cx="${cx}" cy="${y}" r="8" fill="${C.bar}"/>`,
      `<text x="${cx}" y="${y - 16}" font-size="17" fill="${C.text}" text-anchor="middle">${d.value}</text>`,
      logo(d.name, cx - logoSize / 2, base + 14, logoSize) ||
        `<text x="${cx}" y="${base + 38}" font-size="16" fill="${C.muted}" text-anchor="middle">${esc(d.name)}</text>`,
    )
  })
  return parts.join('\n')
}

const decode = (s: string) =>
  s
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')

/** Reads the chart payloads that the built page passes to its chart components. */
function payloads<T = ChartPayload>(page: string, attr: string): T[] {
  const html = readFileSync(join(distDir, page, 'index.html'), 'utf8')
  const re = new RegExp(`data-${attr}="([^"]*)"`, 'g')
  return [...html.matchAll(re)].map((m) => JSON.parse(decode(m[1]!)))
}

function findPayload(
  page: string,
  attr: string,
  match: (p: ChartPayload) => boolean,
) {
  const payload = payloads(page, attr).find(match)
  if (!payload) throw new Error(`No ${attr} chart found on /${page}/`)
  return payload
}

const points = (p: ChartPayload): Point[] =>
  p.data.flatMap((d) => (d.value == null ? [] : [{ ...d, value: d.value }]))

function frontmatter(file: string) {
  const src = readFileSync(join(contentDir, file), 'utf8')
  const fm = /^---\n([\s\S]*?)\n---/.exec(src)?.[1] ?? ''
  const get = (key: string) =>
    new RegExp(`^${key}: (.*)$`, 'm').exec(fm)?.[1]?.trim() ?? ''
  return { title: get('title'), description: get('description') }
}

function render(name: string, svg: string) {
  const png = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    font: { fontFiles, loadSystemFonts: false, defaultFontFamily: FONT },
  })
    .render()
    .asPng()
  const file = join(outDir, `${name}.png`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, png)
  console.log(`${file} (${Math.round(png.length / 1024)} KB)`)
}

// Home: a card per framework.
{
  const names = findPayload(
    'dev-time',
    'comparison',
    (p) => p.id === 'nodeModulesSize',
  ).data.map((d) => d.name)
  const cols = 5
  const cellW = (W - PAD * 2) / cols
  const cells = names
    .map((n, i) => {
      const x = PAD + cellW * (i % cols)
      const y = 330 + Math.floor(i / cols) * 112
      return `<rect x="${x}" y="${y}" width="${cellW - 16}" height="92" rx="10" fill="${C.panel}" stroke="${C.grid}" stroke-width="1.5"/>
        ${logo(n, x + 16, y + 29, 34)}
        <text x="${x + 60}" y="${y + 53}" font-size="19" font-weight="500" fill="${C.text}">${esc(n)}</text>`
    })
    .join('\n')
  render('index', frame({ ...frontmatter('index.mdx'), body: cells }))
}

// Dev Time: node_modules size.
{
  const p = findPayload(
    'dev-time',
    'comparison',
    (p) => p.id === 'nodeModulesSize',
  )
  render(
    'dev-time',
    frame({
      ...frontmatter('dev-time.mdx'),
      body: barChart('Node Modules Size', points(p), 'mb'),
    }),
  )
}

// Run Time: client first paint, the first chart on the page.
{
  const p = findPayload(
    'run-time',
    'comparison',
    (p) => p.id === 'clientSideRendered.firstPaint' && p.view === 'bars',
  )
  render(
    'run-time',
    frame({
      ...frontmatter('run-time.mdx'),
      body: barChart('Client First Paint (Lighthouse)', points(p), 'ms'),
    }),
  )
}

// Baseline: effective Baseline year per framework.
{
  const [p] = payloads<{ rows: { name: string; year: number | null }[] }>(
    'baseline',
    'baseline',
  )
  if (!p) throw new Error('No baseline chart found on /baseline/')
  const data = p.rows.flatMap((r) =>
    r.year == null ? [] : [{ name: r.name, value: r.year }],
  )
  render(
    'baseline',
    frame({
      ...frontmatter('baseline.mdx'),
      body: yearChart('Effective Baseline Year', data),
    }),
  )
}

// Impact: upstream changes per project, counted from the list items.
{
  const src = readFileSync(join(contentDir, 'impact.md'), 'utf8')
  const counts = new Map<string, number>()
  let section = ''
  for (const line of src.split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3).trim()
    else if (line.startsWith('- ['))
      counts.set(section, (counts.get(section) ?? 0) + 1)
  }
  const data = [...counts]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
  const top = 356
  const rowH = 40
  const maxW = W - PAD * 2 - 260
  const max = Math.max(...data.map((d) => d.value))
  const total = data.reduce((sum, d) => sum + d.value, 0)
  const rows = data
    .map((d, i) => {
      const y = top + i * rowH
      const w = Math.max(8, (maxW * d.value) / max)
      return `${logo(d.name, PAD, y + 2, 26)}
        <text x="${PAD + 38}" y="${y + 22}" font-size="20" fill="${C.text}">${esc(d.name)}</text>
        <rect x="${PAD + 200}" y="${y + 4}" width="${w}" height="22" rx="4" fill="${C.bar}"/>
        <text x="${PAD + 200 + w + 12}" y="${y + 22}" font-size="18" fill="${C.text}">${d.value}</text>`
    })
    .join('\n')
  render(
    'impact',
    frame({
      ...frontmatter('impact.md'),
      body: `<text x="${PAD}" y="${top - 24}" font-size="20" font-weight="500" fill="${C.text}">${total} upstream changes by project</text>\n${rows}`,
    }),
  )
}

// Framework pages: node_modules size by version, or the first chart with
// more than one version.
for (const file of readdirSync(join(contentDir, 'framework'))) {
  const slug = file.replace(/\.mdx?$/, '')
  const meta = frontmatter(`framework/${file}`)
  const lines = payloads(`framework/${slug}`, 'version-line')
  const hasHistory = (p: ChartPayload) => points(p).length > 1
  const p =
    lines.find((p) => p.id === 'nodeModulesSize' && hasHistory(p)) ??
    lines.find(hasHistory) ??
    lines.find((p) => p.id === 'nodeModulesSize')
  if (!p) throw new Error(`No version chart found on /framework/${slug}/`)
  render(
    `framework/${slug}`,
    frame({
      ...meta,
      titleLogo: meta.title,
      body: lineChart(`${p.title} by version`, points(p), p.valueFormat),
    }),
  )
}
