import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import type { ComponentProps } from 'astro/types'
import ComparisonBarChart from '../ComparisonBarChart.astro'
import OverviewTile from '../OverviewTile.astro'
import OverviewTiles from '../OverviewTiles.astro'
import StatsTable from '../StatsTable.astro'
import { prepareNodeModulesSizeComparison } from '../../lib/chart-measurements'
import { frameworks } from './frameworks'

const MB = 1024 * 1024

const barChart = (): ComponentProps<typeof ComparisonBarChart> =>
  prepareNodeModulesSizeComparison(
    frameworks.map((framework) => ({
      ...framework,
      frameworkVersion: '1.0.0',
      install: {
        duration: { median: 1000 },
        nodeModulesSize: { value: framework.sizeMb * MB, unit: 'bytes' },
      },
    })),
  )

const statsTable = (): ComponentProps<typeof StatsTable> => ({
  label: 'Node modules size by framework',
  columns: [
    {
      key: 'name',
      header: 'Framework',
      nameCell: true,
      href: (row) =>
        row.package === 'app-baseline-html'
          ? null
          : `/framework/${row.package}`,
    },
    { key: 'size', header: 'Node Modules Size' },
  ],
  data: frameworks.map(({ name, package: pkg, sizeMb }) => ({
    name,
    package: pkg,
    size: pkg === 'app-pracht' ? undefined : `${sizeMb} MB`,
  })),
})

const overviewTiles: ComponentProps<typeof OverviewTile>[] = [
  {
    label: 'Starter dependencies',
    value: 9,
    format: 'count',
    href: '#dependency-counts',
  },
  {
    label: 'Node modules size',
    value: 487.82,
    format: 'mb',
    href: '#node-modules-size',
  },
  {
    label: 'Cold build time',
    value: 4.12,
    format: 's',
    href: '#build-and-install-times',
  },
  {
    label: 'Dev server startup',
    value: 2.03,
    format: 's',
    href: '#dev-server-startup',
  },
  {
    label: 'SSR first contentful paint',
    value: null,
    format: 'ms',
    href: '#server-side-rendered-tests-lighthouse',
  },
]

export type FixtureName = 'barChart' | 'statsTable' | 'overviewTiles'

type Component = Parameters<AstroContainer['renderToString']>[0]

const fixtures: Record<
  FixtureName,
  (container: AstroContainer) => Promise<{
    component: Component
    props?: Record<string, unknown>
    slots?: Record<string, string>
  }>
> = {
  barChart: async () => ({ component: ComparisonBarChart, props: barChart() }),
  statsTable: async () => ({ component: StatsTable, props: statsTable() }),
  overviewTiles: async (container) => {
    const tiles = await Promise.all(
      overviewTiles.map((props) =>
        container.renderToString(OverviewTile, { props }),
      ),
    )
    return { component: OverviewTiles, slots: { default: tiles.join('') } }
  },
}

export async function renderFixture(name: FixtureName) {
  const container = await AstroContainer.create()
  const { component, props, slots } = await fixtures[name](container)
  return container.renderToString(component, { props, slots })
}
