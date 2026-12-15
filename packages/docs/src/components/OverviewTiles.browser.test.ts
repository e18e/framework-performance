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

test('links each tile to its section with label, value, change and rank as its name', async () => {
  await renderIn('37rem')

  const links = [
    [
      'Starter dependencies 9 down 10% since v5.0.0, better Rank 1 of 10',
      '#dependency-counts',
    ],
    [
      'Node modules size 487.82 MB up 3% since v5.0.0, worse Rank 4 of 10',
      '#node-modules-size',
    ],
    [
      'Cold build time 4.12s No change since v5.0.0 Rank 10 of 10',
      '#build-and-install-times',
    ],
    ['Dev server startup 2.03s Rank 2 of 10', '#dev-server-startup'],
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
  expect(link.element().querySelector('.overview-tile-change')).toBeNull()
  expect(link.element().querySelector('.overview-tile-rank')).toBeNull()
})

test('colours change by direction', async () => {
  await renderIn('37rem')

  const changes = Array.from(
    document.querySelectorAll<HTMLElement>('.overview-tile-change'),
  )
  expect(changes.map((change) => change.dataset.direction)).toEqual([
    'better',
    'worse',
    'same',
  ])
  const colors = changes.map((change) => getComputedStyle(change).color)
  expect(new Set(colors).size).toBe(3)
})

for (const width of ['37rem', '705px']) {
  test(`lays out three wide tiles per row at ${width} desktop content width`, async () => {
    await renderIn(width)

    const firstTop = tiles()[0]!.offsetTop
    expect(tiles()).toHaveLength(5)
    expect(tiles().filter((tile) => tile.offsetTop === firstTop)).toHaveLength(
      3,
    )
    for (const tile of tiles()) {
      expect(tile.getBoundingClientRect().width).toBeGreaterThanOrEqual(176)
    }
  })
}

test('fits two tiles per row at 390px phone content width', async () => {
  await renderIn('343px')

  const tops = new Set(tiles().map((tile) => tile.offsetTop))
  expect(tops.size).toBe(3)
})

test('wraps on narrow screens without overflowing', async () => {
  await renderIn('20rem')

  const tops = new Set(tiles().map((tile) => tile.offsetTop))
  expect(tops.size).toBeGreaterThan(1)
  for (const tile of tiles()) {
    const parts = tile.querySelectorAll<HTMLElement>(
      'a, .overview-tile-change, .overview-tile-rank',
    )
    for (const part of parts) {
      expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth)
    }
  }
})

test('has no axe violations in dark and light themes', async () => {
  for (const theme of ['dark', 'light']) {
    document.documentElement.dataset.theme = theme
    await renderIn('37rem')
    await expectNoAxeViolations(document.querySelector('.overview-tiles')!)
  }
})
