import { join } from 'node:path'
import type { FrameworkConfig, PackageJson, TestConfig } from '../../types.ts'
import { getInstalledFrameworkPackage } from '../../utils/package-metadata.ts'
import { packagesDir } from '../../utils/paths.ts'
import {
  getDependencyGraph,
  resolveIsolatedLockfile,
} from '../../utils/pnpm-lockfile.ts'
import { countAstroCompiledDependencies } from './count-astro-compiled-dependencies.ts'
import { countNextCompiledDependencies } from './count-next-compiled-dependencies.ts'
import { countNuxtCompiledDependencies } from './count-nuxt-compiled-dependencies.ts'
import { countVoidCompiledDependencies } from './count-void-compiled-dependencies.ts'

function countCompiledDependencies(
  frameworkName: string,
  frameworkDir: string,
  packageJson: PackageJson,
): number {
  switch (frameworkName) {
    case 'astro':
      return countAstroCompiledDependencies(frameworkDir)
    case 'next':
      return countNextCompiledDependencies(frameworkDir)
    case 'nuxt':
      return countNuxtCompiledDependencies(packageJson)
    case 'void':
      return countVoidCompiledDependencies(frameworkDir)
    default:
      return 0
  }
}

export function runCoreDependencies(
  { frameworkPackage, name }: FrameworkConfig,
  starter: TestConfig,
) {
  const starterDir = join(packagesDir, starter.package)
  const frameworkDir = join(starterDir, 'node_modules', frameworkPackage)
  const packageJson = getInstalledFrameworkPackage(
    starter.package,
    frameworkPackage,
  )
  const lockfile = resolveIsolatedLockfile(starterDir, {
    dependencies: { [frameworkPackage]: packageJson.version },
  })

  return {
    coreCompiled: {
      value: countCompiledDependencies(name, frameworkDir, packageJson),
      unit: 'count',
    },
    coreDev: {
      value: Object.keys(packageJson.devDependencies ?? {}).length,
      unit: 'count',
    },
    coreProd: {
      value: Object.keys(packageJson.dependencies ?? {}).length,
      unit: 'count',
    },
    coreTransitive: {
      value: getDependencyGraph(lockfile).transitiveCount,
      unit: 'count',
    },
  }
}
