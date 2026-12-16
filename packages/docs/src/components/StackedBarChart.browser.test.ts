import { beforeAll, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import '../styles/bar-chart.css'
import './StackedBarChart.astro?astro&type=style&index=0&lang.css'
import { expectNoAxeViolations, render } from './test/browser'

const chart = () => document.querySelector<HTMLElement>('.stacked-chart')!

const svgs = () => chart().querySelectorAll('svg.ts-chart')

const svgSize = () => {
  const box = svgs()[0]?.getBoundingClientRect()
  return box && { width: Math.round(box.width), height: Math.round(box.height) }
}

const logos = () =>
  Array.from(chart().querySelectorAll<HTMLElement>('.logo-layer > *'))

const drawnFrameworks = () =>
  logos().map((logo) => logo.getAttribute('alt') ?? logo.title)

const tableRows = () =>
  Array.from(document.querySelectorAll('.sr-only tr'), (row) =>
    Array.from(row.children, (cell) => cell.textContent?.trim()),
  )

beforeAll(async () => {
  await page.viewport(1200, 900)
  document.body.innerHTML = await render('stackedBarChart')
  await import('./StackedBarChart.astro?astro&type=script&index=0&lang.ts')
})

test('fills its container width at the height reserved for six rows', async () => {
  const height = 6 * 44 + 12
  const host = chart().querySelector<HTMLElement>('.bar-chart-host')!
  expect(getComputedStyle(host).height).toBe(`${height}px`)
  for (const width of [1200, 500]) {
    await page.viewport(width, 900)
    await expect.poll(svgSize).toEqual({ width: chart().clientWidth, height })
  }
  await page.viewport(1200, 900)
})

test('draws every framework, smallest total first', async () => {
  await expect
    .poll(drawnFrameworks)
    .toEqual([
      'Baseline HTML',
      'Pracht',
      'Astro',
      'SvelteKit',
      'Nuxt',
      'Next.js',
    ])
})

test('lines each logo up with its own row', async () => {
  await expect.poll(svgSize).toBeTruthy()

  const boxes = logos().map((logo) => logo.getBoundingClientRect())
  const tops = boxes.map((box) => box.top)
  expect(
    tops.slice(1).map((top, index) => Math.round(top - tops[index]!)),
  ).toEqual([44, 44, 44, 44, 44])
  expect(new Set(boxes.map((box) => Math.round(box.left))).size).toBe(1)
})

test('lists every series in the legend', () => {
  expect(
    Array.from(document.querySelectorAll('.legend li'), (item) =>
      item.textContent?.trim(),
    ),
  ).toEqual(['Production', 'Development', 'Compiled / Vendored'])
})

test('has a data table with each segment', () => {
  const rows = tableRows()
  expect(rows[0]).toEqual([
    'Framework',
    'Production',
    'Development',
    'Compiled / Vendored',
  ])
  expect(rows).toContainEqual(['Next.js', '180', '90', '5'])
  expect(rows).toContainEqual(['Baseline HTML', '1', '0', '0'])
})

test('redraws in place when the theme changes', async () => {
  await expect.poll(svgSize).toBeTruthy()

  document.documentElement.dataset.theme = 'dark'
  await new Promise((resolve) => requestAnimationFrame(resolve))
  await expect.poll(() => svgs().length).toBe(1)
  await expect.poll(() => logos().length).toBe(6)
  delete document.documentElement.dataset.theme
})

test('has no axe violations', async () => {
  await expect.poll(svgSize).toBeTruthy()

  await expectNoAxeViolations(chart().closest('figure')!)
})
