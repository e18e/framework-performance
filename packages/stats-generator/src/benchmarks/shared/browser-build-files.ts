import { access } from 'node:fs/promises'
import { join } from 'node:path'
import { glob } from 'tinyglobby'
import { packagesDir } from '../../utils/paths.ts'

import type { TestConfig } from '../../types.ts'

const IGNORED_BUILD_SEGMENTS = [
  '/build/',
  '/cache/',
  '/diagnostics/',
  '/server/',
  '/standalone/',
  '/trace/',
  '/types/',
]
const IGNORED_BUILD_FILES = [
  '/env.js',
  '/handler.js',
  '/index.js',
  '/required-server-files.js',
  '/shims.js',
]

function isBrowserSourceFile(filePath: string) {
  const normalized = `/${filePath.split('\\').join('/')}`

  if (IGNORED_BUILD_FILES.includes(normalized)) {
    return false
  }

  return !IGNORED_BUILD_SEGMENTS.some((segment) => normalized.includes(segment))
}

export function browserBuildPath(
  packageName: string,
  projectConfig: TestConfig,
) {
  return join(
    packagesDir,
    packageName,
    projectConfig.browserBuildOutputDir ?? projectConfig.buildOutputDir,
  )
}

/** Files matching `pattern` which the browser can load, relative to the build. */
export async function findBrowserFiles(
  buildOutputPath: string,
  pattern: string,
) {
  await access(buildOutputPath)
  const files = await glob(pattern, { cwd: buildOutputPath }).catch(() => [])
  return files.filter(isBrowserSourceFile)
}
