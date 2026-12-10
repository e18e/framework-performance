import { beforeAll, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import { SHARED_CHART_HEIGHT } from '../lib/chart'
import './ComparisonLineChart.astro?astro&type=style&index=0&lang.css'
import { expectNoAxeViolations, render } from './test/browser'

const chart = () =>
  document.querySelector<HTMLElement>('.comparison-line-chart-wrapper')!

const svgSize = () => {
  const box = chart().querySelector('svg.ts-chart')?.getBoundingClientRect()
  return box && { width: Math.round(box.width), height: Math.round(box.height) }
}

beforeAll(async () => {
  await page.viewport(1200, 900)
  document.body.innerHTML = await render('lineChart')
  await import('./ComparisonLineChart.astro?astro&type=script&index=0&lang.ts')
})

test('fills its container width at the fixed chart height', async () => {
  for (const width of [1200, 500]) {
    await page.viewport(width, 900)
    await expect
      .poll(svgSize)
      .toEqual({ width: chart().clientWidth, height: SHARED_CHART_HEIGHT })
  }
  await page.viewport(1200, 900)
})

test('keeps formatted values, versions and missing points in the data table', () => {
  const table = chart().querySelector('table')!
  expect(table.querySelector('caption')?.textContent).toContain(
    'Build time by month',
  )
  const rows = Array.from(
    table.querySelectorAll<HTMLTableRowElement>('tbody tr'),
  ).map((row) => Array.from(row.cells).map((cell) => cell.textContent?.trim()))
  expect(rows).toEqual([
    ['Astro', '12s (v1.0.0)', '10s (v1.1.0)'],
    ['Baseline HTML', '—', '1s (v1.0.0)'],
  ])
})

test('has no axe violations', async () => {
  await expect.poll(svgSize).toBeTruthy()
  await expectNoAxeViolations(chart().closest('.comparison-line-chart')!)
})
