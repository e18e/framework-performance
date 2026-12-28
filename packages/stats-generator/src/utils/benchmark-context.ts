import {
  frameworksConfig,
  type FrameworkConfig,
} from '@framework-performance/results/frameworks-config'
import type { FrameworkProject } from '@framework-performance/results/benchmark-types'
import { getInstalledFrameworkPackage } from './package-metadata.ts'

export function requireMeasurements(
  framework: FrameworkConfig,
  measurements: FrameworkConfig['measurements'],
) {
  if (
    !measurements.some((measurement) =>
      framework.measurements.includes(measurement),
    )
  ) {
    throw new Error(
      `${framework.name} requires at least one configured measurement from: ${measurements.join(', ')}`,
    )
  }
}

export function getBenchmarkContext({
  project,
  frameworkName = process.argv[2],
}: {
  project: FrameworkProject
  frameworkName?: string
}) {
  if (!frameworkName)
    throw new Error('Framework name is required (e.g. astro).')

  const framework = frameworksConfig.find(({ name }) => name === frameworkName)
  if (!framework) throw new Error(`Unknown framework: ${frameworkName}`)
  const projectConfig = framework[project]
  if (!projectConfig)
    throw new Error(`No ${project} configured for ${frameworkName}`)
  return {
    packageName: projectConfig.package,
    framework,
    projectConfig,
    get frameworkVersion() {
      if (framework.frameworkPackage === 'node') return process.versions.node
      return getInstalledFrameworkPackage(
        projectConfig.package,
        framework.frameworkPackage,
      ).version
    },
  }
}
