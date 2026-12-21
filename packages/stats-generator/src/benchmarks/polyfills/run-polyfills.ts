import { PolyfillsBenchmark } from '@framework-performance/results/benchmark-schemas'
import { browserBuildPath } from '../shared/browser-build-files.ts'
import { findPolyfills } from './polyfills.ts'

import type { TestConfig } from '../../types.ts'

// These replace `window.fetch` with a function of their own, but still call the
// native one, which the detector takes for a polyfill.
const FETCH_WRAPPERS = ['starter-solid', 'starter-sveltekit']

export async function runPolyfills(
  packageName: string,
  projectConfig: TestConfig,
) {
  const buildOutputPath = browserBuildPath(packageName, projectConfig)
  console.info(`Scanning for polyfills in ${packageName} build output...\n`)
  console.info(`  Build output: ${buildOutputPath}`)

  const stats = PolyfillsBenchmark.parse({
    project: 'starter',
    name: 'polyfills',
    files: await findPolyfills(
      buildOutputPath,
      FETCH_WRAPPERS.includes(packageName) ? ['fetch'] : [],
    ),
  })

  for (const { file, size, oldBrowsersOnly, features } of stats.files) {
    console.info(
      `  ${file} (${(size.value / 1024).toFixed(1)} KB${oldBrowsersOnly ? ', old browsers only' : ''}): ${features.join(', ')}`,
    )
  }
  if (stats.files.length === 0) console.info('  No polyfills detected.')
  return stats
}
