import { experimental_AstroContainer as AstroContainer } from 'astro/container'
import type { ComponentProps } from 'astro/types'
import ComparisonBarChart from '../ComparisonBarChart.astro'
import ComparisonLineChart from '../ComparisonLineChart.astro'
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

const lineChart = (): ComponentProps<typeof ComparisonLineChart> => ({
  id: 'build-time-history',
  title: 'Build time',
  description: 'Build time across two releases.',
  scale: 'months',
  tooltip: 'compare',
  valueFormat: 's',
  yAxisLabel: 'Build time',
  xValues: ['2026-10', '2026-11'],
  series: [
    {
      id: 'astro',
      name: 'Astro',
      color: { light: '#ff5d01', dark: '#ff7a33' },
      variant: 'solid',
      points: [
        { x: '2026-10', value: 12.4, version: '1.0.0' },
        { x: '2026-11', value: 10.2, version: '1.1.0' },
      ],
    },
    {
      id: 'baseline',
      name: 'Baseline HTML',
      color: { light: '#6b7280', dark: '#9ca3af' },
      variant: 'segmented',
      points: [
        { x: '2026-10', value: null, version: null },
        { x: '2026-11', value: 1.1, version: '1.0.0' },
      ],
    },
  ],
})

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

export type FixtureName = 'barChart' | 'lineChart' | 'statsTable'

type Component = Parameters<AstroContainer['renderToString']>[0]

const fixtures: Record<
  FixtureName,
  () => { component: Component; props: Record<string, unknown> }
> = {
  barChart: () => ({ component: ComparisonBarChart, props: barChart() }),
  lineChart: () => ({ component: ComparisonLineChart, props: lineChart() }),
  statsTable: () => ({ component: StatsTable, props: statsTable() }),
}

export async function renderFixture(name: FixtureName) {
  const { component, props } = fixtures[name]()
  const container = await AstroContainer.create()
  return container.renderToString(component, { props })
}
