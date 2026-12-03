import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { FrameworkConfig, PackageJson } from '../../types.ts'
import { packagesDir } from '../../utils/paths.ts'
import { countTransitiveDependencies } from '../../utils/pnpm-lockfile.ts'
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
    case 'baseline-html':
      return 0
    case 'astro':
      return countAstroCompiledDependencies(frameworkDir)
    case 'next':
      return countNextCompiledDependencies(frameworkDir)
    case 'nuxt':
      return countNuxtCompiledDependencies(packageJson)
    case 'pracht':
      return 0
    case 'react-router':
      return 0
    case 'solid-start':
      return 0
    case 'solid':
      return 0
    case 'sveltekit':
      return 0
    case 'tanstack':
      return 0
    case 'void':
      return countVoidCompiledDependencies(frameworkDir)
    default:
      return 0
  }
}

export function runCoreDependencies(
  starterPackageName: string,
  { frameworkPackage, name }: FrameworkConfig,
) {
  const frameworkDir = join(
    packagesDir,
    starterPackageName,
    'node_modules',
    frameworkPackage,
  )
  const packageJson = JSON.parse(
    readFileSync(join(frameworkDir, 'package.json'), 'utf-8'),
  ) as PackageJson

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
      value: countTransitiveDependencies(
        readFileSync(
          join(packagesDir, starterPackageName, 'pnpm-lock.yaml'),
          'utf-8',
        ),
        [frameworkPackage],
      ),
      unit: 'count',
    },
  }
}
