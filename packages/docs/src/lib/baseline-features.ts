import type { BrowserBaselineBenchmark } from '@framework-performance/results/benchmark-schemas'
import type { z } from 'astro/zod'
import { formatFirstName } from './utils.ts'

type Baseline = Pick<
  z.output<typeof BrowserBaselineBenchmark>,
  'baselineYear' | 'baselineFeatures'
>

/** The features that set the year, or the ones without a year when it is limited */
export function formatBaselineFeatures(baseline: Baseline | undefined) {
  const ids = (baseline?.baselineFeatures ?? [])
    .filter(({ year }) => year === baseline?.baselineYear)
    .map(({ id }) => id)

  return formatFirstName(ids) || '—'
}
