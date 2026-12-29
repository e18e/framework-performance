import { copyFile, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  baselineStatusOf,
  detectBaselineTargetForFeatures,
  detectBaselineYearForFeatures,
  detectFeatures,
  yearOf,
} from 'baseline-detector'
import { withBenchmarkServer } from '../../app-servers/benchmark-server.ts'
import { getHost } from '../../app-servers/common.ts'
import {
  browserBuildPath,
  findBrowserFiles,
} from '../shared/browser-build-files.ts'

import type { TestConfig } from '../../types.ts'

const BASELINE_HOST = getHost()
const BASELINE_PORT = 3004

const JS_FILE_GLOB = '**/*.{js,jsx,mjs,cjs,ts,mts,cts,tsx,vue,svelte}'
const APP_FILE_GLOB = '**/*.{js,jsx,mjs,cjs,ts,mts,cts,tsx,vue,svelte,css}'
// Browsers skip these features without breaking the page.
const SAFE_FEATURE_IDS = [
  'cursor',
  'resize',
  'font-family-ui',
  'clip',
  'font-metric-overrides',
  'background-clip-text',
  'fetch-priority',
  'display-contents',
]

async function stageBrowserBuildFiles(
  buildOutputPath: string,
  fileGlob: string,
) {
  const browserSourceFiles = await findBrowserFiles(buildOutputPath, fileGlob)
  const scanDir = await mkdtemp(join(tmpdir(), 'framework-browser-baseline-'))

  for (const file of browserSourceFiles) {
    const outputPath = join(scanDir, file)
    await mkdir(dirname(outputPath), { recursive: true })
    await copyFile(join(buildOutputPath, file), outputPath)
  }

  return {
    scanDir,
    copiedFileCount: browserSourceFiles.length,
  }
}

/** Scans the built JS. For an app, also the built CSS and the HTML it served. */
export async function scanBaselineFeatures(
  packageName: string,
  buildOutputPath: string,
  servedHtml?: string,
) {
  const { scanDir, copiedFileCount } = await stageBrowserBuildFiles(
    buildOutputPath,
    servedHtml === undefined ? JS_FILE_GLOB : APP_FILE_GLOB,
  )

  try {
    if (servedHtml !== undefined)
      await writeFile(join(scanDir, 'index.html'), servedHtml)

    console.info(
      `Scanning browser baseline features in ${packageName} build output...\n`,
    )
    console.info(`  Build output: ${buildOutputPath}`)
    console.info(`  Staged ${copiedFileCount} browser source file(s).`)

    const featuresByFile = await detectFeatures({ cwd: scanDir })
    // These packages bundle optional Temporal serialization support (devalue in
    // Nuxt/SvelteKit/Void, seroval in Solid/TanStack Start). Their application
    // code does not serialize Temporal values, so this is not a browser
    // requirement.
    const ignoredFeatureIds = [
      'starter-nuxt',
      'starter-sveltekit',
      'starter-tanstack-start-react',
      'starter-void',
      'app-nuxt',
      'app-solid',
      'app-sveltekit',
      'app-tanstack-start-react',
      'app-void',
    ].includes(packageName)
      ? [...SAFE_FEATURE_IDS, 'temporal']
      : SAFE_FEATURE_IDS
    for (const features of featuresByFile.values()) {
      for (const feature of features) {
        if (ignoredFeatureIds.includes(feature.id)) features.delete(feature)
      }
    }
    const featureIds = [
      ...new Set(
        [...featuresByFile.values()].flatMap((features) =>
          [...features].map((feature) => feature.id),
        ),
      ),
    ].sort()
    const target =
      featureIds.length === 0
        ? null
        : detectBaselineTargetForFeatures(featuresByFile)
    const stats = {
      baselineStatus: target?.status ?? null,
      baselineYear:
        target === null ? null : detectBaselineYearForFeatures(featuresByFile),
      baselineReason: target?.reasons.length ? target.reasons : null,
      baselineFeatureCount: { value: featureIds.length, unit: 'count' },
      baselineFeatures: featureIds.map((id) => ({
        id,
        status: baselineStatusOf(id),
        year: yearOf(id),
      })),
    }

    const label =
      stats.baselineStatus === null
        ? 'none'
        : stats.baselineStatus === false
          ? 'limited'
          : stats.baselineStatus
    console.info(`  Detected ${featureIds.length} web platform feature(s).`)
    console.info(
      `  Baseline target: ${label}${stats.baselineReason ? ` (${stats.baselineReason.join(', ')})` : ''}`,
    )

    return stats
  } finally {
    await rm(scanDir, { recursive: true, force: true })
  }
}

async function fetchServedHtml(project: TestConfig, path: string) {
  return withBenchmarkServer(
    project,
    { host: BASELINE_HOST, port: BASELINE_PORT, readinessPath: path },
    async (url) => {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`${path} responded with ${response.status}`)
      }
      return response.text()
    },
  )
}

/** Scans a project's built JS, plus its CSS and the HTML at `pagePath` if given. */
export async function runBrowserBaseline(
  project: TestConfig,
  pagePath?: string,
) {
  return scanBaselineFeatures(
    project.package,
    browserBuildPath(project.package, project),
    pagePath === undefined
      ? undefined
      : await fetchServedHtml(project, pagePath),
  )
}
