import { afterEach, expect, test } from 'vitest'
import { page } from 'vitest/browser'
import './OverviewTile.astro?astro&type=style&index=0&lang.css'
import './OverviewTiles.astro?astro&type=style&index=0&lang.css'
import { expectNoAxeViolations, render } from './test/browser'

const tiles = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.overview-tiles li'))

const renderIn = async (width: string) => {
  document.body.innerHTML = `<div style="width: ${width}">${await render('overviewTiles')}</div>`
}

afterEach(() => {
  delete document.documentElement.dataset.theme
})

test('links each tile to its section with the label and value as its name', async () => {
  await renderIn('37rem')

  const links = [
    ['Starter dependencies 9', '#dependency-counts'],
    ['Node modules size 487.82 MB', '#node-modules-size'],
    ['Cold build time 4.12s', '#build-and-install-times'],
    ['Dev server startup 2.03s', '#dev-server-startup'],
  ]
  for (const [name, href] of links) {
    await expect
      .element(page.getByRole('link', { name, exact: true }))
      .toHaveAttribute('href', href!)
  }
})

test('shows a dash when there is no value', async () => {
  await renderIn('37rem')

  const link = page.getByRole('link', {
    name: 'SSR first contentful paint No data',
    exact: true,
  })
  await expect
    .element(link)
    .toHaveAttribute('href', '#server-side-rendered-tests-lighthouse')
  expect(
    link.element().querySelector('.overview-tile-value')!.textContent?.trim(),
  ).toBe('—No data')
})

test('fits five tiles in one row at desktop content width', async () => {
  await renderIn('37rem')

  const tops = new Set(tiles().map((tile) => tile.offsetTop))
  expect(tiles()).toHaveLength(5)
  expect(tops.size).toBe(1)
})

test('wraps on narrow screens without overflowing', async () => {
  await renderIn('20rem')

  const tops = new Set(tiles().map((tile) => tile.offsetTop))
  expect(tops.size).toBeGreaterThan(1)
  for (const tile of tiles()) {
    const link = tile.querySelector('a')!
    expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth)
  }
})

test('has no axe violations in dark and light themes', async () => {
  for (const theme of ['dark', 'light']) {
    document.documentElement.dataset.theme = theme
    await renderIn('37rem')
    await expectNoAxeViolations(document.querySelector('.overview-tiles')!)
  }
})
