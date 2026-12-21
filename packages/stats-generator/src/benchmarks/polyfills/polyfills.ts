import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { detectPolyfills } from '@e18e/web-features-polyfills'
import { glob } from 'tinyglobby'
import { findBrowserFiles } from '../shared/browser-build-files.ts'

/** Paths of the scripts which the build's HTML loads with `nomodule`. */
async function findNoModuleScripts(buildOutputPath: string) {
  const pages = await glob('**/*.html', {
    cwd: buildOutputPath,
    absolute: true,
  })
  const paths = new Set<string>()
  for (const page of pages) {
    const html = await readFile(page, 'utf8')
    for (const [tag] of html.matchAll(/<script\b[^>]*\snomodule\b[^>]*>/gi)) {
      const src = tag.match(/\ssrc="([^"]+)"/i)?.[1]
      if (src) paths.add(new URL(src, 'http://localhost').pathname)
    }
  }
  return [...paths]
}

/** The browser files of a build which polyfill web features. */
export async function findPolyfills(
  buildOutputPath: string,
  ignoredFeatures: string[] = [],
) {
  const files = await findBrowserFiles(buildOutputPath, '**/*.{js,mjs}')
  const noModuleScripts = await findNoModuleScripts(buildOutputPath)
  const found = []

  for (const file of files.sort()) {
    const source = await readFile(join(buildOutputPath, file), 'utf8')
    const features = [...detectPolyfills(source)]
      .filter((feature) => !ignoredFeatures.includes(feature))
      .sort()
    if (features.length === 0) continue
    found.push({
      file,
      size: { value: Buffer.byteLength(source), unit: 'bytes' as const },
      // Pages can serve the build from a prefix, e.g. `/_next/static/...`
      oldBrowsersOnly: noModuleScripts.some((path) =>
        path.endsWith(`/${file}`),
      ),
      features,
    })
  }

  return found
}
