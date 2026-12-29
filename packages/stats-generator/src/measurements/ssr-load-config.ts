import { measurementsConfig } from '@framework-performance/results/measurements-config'
import type { FrameworkConfig } from '../types.ts'

export type SSRLoadMeasurementName = 'ssrLoad' | 'ssrLoadRouterLinks'

export function getSSRLoadPath(
  framework: FrameworkConfig,
  name: SSRLoadMeasurementName,
): string {
  const supportsRouterLinks =
    framework.measurements.includes('ssrLoadRouterLinks')
  if (name === 'ssrLoadRouterLinks' && !supportsRouterLinks)
    throw new Error(`Router link load is not supported for ${framework.name}`)
  return name === 'ssrLoad' && supportsRouterLinks
    ? measurementsConfig.ssrLoad.plainLinksPath
    : measurementsConfig[name].path
}
