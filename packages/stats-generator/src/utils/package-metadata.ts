import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { packagesDir } from './paths.ts'
import { readJsonFile } from './files.ts'
import type { PackageJson } from '../types.ts'

export function getPackageJsonDeps(packageName: string) {
  const packageJsonPath = join(packagesDir, packageName, 'package.json')
  const packageJson = JSON.parse(
    readFileSync(packageJsonPath, 'utf-8'),
  ) as PackageJson

  return {
    dependencies: packageJson.dependencies ?? {},
    devDependencies: packageJson.devDependencies ?? {},
  }
}

export function getInstalledFrameworkPackage(
  packageName: string,
  frameworkPackage: string,
) {
  const pkgJsonPath = join(
    packagesDir,
    packageName,
    'node_modules',
    frameworkPackage,
    'package.json',
  )
  const pkg = readJsonFile<PackageJson & { version: string }>(pkgJsonPath)
  if (typeof pkg?.version !== 'string' || !pkg.version)
    throw new Error(
      `Missing framework version for ${frameworkPackage} in ${packageName}`,
    )
  return pkg
}
