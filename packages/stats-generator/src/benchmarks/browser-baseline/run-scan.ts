import {
  BrowserBaselineBenchmark,
  CssBaselineBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  baselineStatusOf,
  detectBaselineTargetForFeatures,
  detectBaselineYearForFeatures,
  detectFeatures,
  detectFeaturesForSource,
  yearOf,
} from 'baseline-detector'
import { findBrowserFiles } from '../shared/browser-build-files.ts'

import type { FeatureMap } from 'baseline-detector'

const SOURCE_FILE_GLOB = '**/*.{js,jsx,mjs,cjs,ts,mts,cts,tsx,vue,svelte}'
const STYLE_TAG = /<style\b[^>]*>([\s\S]*?)<\/style>/gi
const STYLE_ATTRIBUTE = /\sstyle=(?:"([^"]*)"|'([^']*)')/gi

async function stageBrowserBuildFiles(buildOutputPath: string) {
  const browserSourceFiles = await findBrowserFiles(
    buildOutputPath,
    SOURCE_FILE_GLOB,
  )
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

function summarizeBaseline(featuresByFile: FeatureMap) {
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
  return {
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
}

function logBaseline(
  kind: string,
  stats: ReturnType<typeof summarizeBaseline>,
) {
  const label =
    stats.baselineStatus === null
      ? 'none'
      : stats.baselineStatus === false
        ? 'limited'
        : stats.baselineStatus
  console.info(
    `  Detected ${stats.baselineFeatureCount.value} ${kind} feature(s).`,
  )
  console.info(
    `  ${kind} baseline target: ${label}${stats.baselineReason ? ` (${stats.baselineReason.join(', ')})` : ''}`,
  )
}

export async function runCssBaseline(buildOutputPath: string) {
  const featuresByFile: FeatureMap = new Map()
  for (const file of await findBrowserFiles(
    buildOutputPath,
    '**/*.{css,html}',
  )) {
    const source = await readFile(join(buildOutputPath, file), 'utf8')
    const styles = file.endsWith('.css')
      ? [source]
      : [
          ...[...source.matchAll(STYLE_TAG)].map((match) => match[1]),
          ...[...source.matchAll(STYLE_ATTRIBUTE)].map(
            (match) => `${match[1] ?? match[2]};`,
          ),
        ]
    styles.forEach((css, index) => {
      const fileName = `${file}.${index}.css`
      for (const [name, features] of detectFeaturesForSource(css, { fileName }))
        featuresByFile.set(name, features)
    })
  }
  const stats = CssBaselineBenchmark.parse({
    project: 'starter',
    name: 'cssBaseline',
    ...summarizeBaseline(featuresByFile),
  })
  logBaseline('CSS', stats)
  return stats
}

export async function runBrowserBaselineScan(
  packageName: string,
  buildOutputPath: string,
) {
  const { scanDir, copiedFileCount } =
    await stageBrowserBuildFiles(buildOutputPath)

  try {
    console.info(`  Staged ${copiedFileCount} browser source file(s).`)

    const featuresByFile = await detectFeatures({ cwd: scanDir })
    // These starters bundle optional Temporal serialization support (devalue
    // in Nuxt/SvelteKit, seroval in TanStack Start). Their application code
    // does not serialize Temporal values, so this is not a browser requirement.
    if (
      [
        'starter-nuxt',
        'starter-sveltekit',
        'starter-tanstack-start-react',
        'starter-void',
      ].includes(packageName)
    ) {
      for (const features of featuresByFile.values()) {
        for (const feature of features) {
          if (feature.id === 'temporal') features.delete(feature)
        }
      }
    }
    const stats = BrowserBaselineBenchmark.parse({
      project: 'starter',
      name: 'browserBaseline',
      ...summarizeBaseline(featuresByFile),
    })
    logBaseline('JS', stats)
    return stats
  } finally {
    await rm(scanDir, { recursive: true, force: true })
  }
}
