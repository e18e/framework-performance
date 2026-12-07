import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import type { ComponentProps } from 'astro/types'
import ComparisonBarChart from '../ComparisonBarChart.astro'
import StackedBarChart from '../StackedBarChart.astro'
import StatsTable from '../StatsTable.astro'
import { prepareNodeModulesSizeComparison } from '../../lib/chart-measurements'
import { coreDependencySeries } from '../../lib/prepare-chart'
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

const stackedBarChart = (): ComponentProps<typeof StackedBarChart> => ({
  title: 'Dependencies by framework',
  series: coreDependencySeries,
  data: frameworks.map(({ name, sizeMb }) => ({
    name,
    values: {
      prod: Math.round(sizeMb),
      dev: Math.round(sizeMb / 2),
      compiled: sizeMb > 10 ? 5 : 0,
    },
  })),
  valueFormat: 'count',
})

export type FixtureName = 'barChart' | 'stackedBarChart' | 'statsTable'

type Component = Parameters<AstroContainer['renderToString']>[0]

const fixtures: Record<
  FixtureName,
  () => { component: Component; props: Record<string, unknown> }
> = {
  barChart: () => ({ component: ComparisonBarChart, props: barChart() }),
  stackedBarChart: () => ({
    component: StackedBarChart,
    props: stackedBarChart(),
  }),
  statsTable: () => ({ component: StatsTable, props: statsTable() }),
}

export async function renderFixture(name: FixtureName) {
  const { component, props } = fixtures[name]()
  const container = await AstroContainer.create()
  return container.renderToString(component, { props })
}
