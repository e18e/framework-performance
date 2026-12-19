import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { packagesDir } from '../../../utils/paths.ts'
import { importWithoutListening } from './nitro.ts'
import type { ServerRenderHandler, WebServerRenderHandler } from '../types.ts'

interface NitroApp {
  fetch: WebServerRenderHandler
}

interface NitroGlobal {
  __nitro__?: NitroApp | { default: NitroApp }
}

export async function buildHandler(): Promise<ServerRenderHandler> {
  const entryPath = join(
    packagesDir,
    'app-tanstack-start-react',
    '.output',
    'server',
    'index.mjs',
  )
  const entryUrl = pathToFileURL(entryPath).href
  await importWithoutListening<Record<string, never>>(entryUrl)
  const nitro = (globalThis as typeof globalThis & NitroGlobal).__nitro__
  // Nitro 3.0.1-alpha.1 exposed the app directly.
  const nitroApp = nitro && 'default' in nitro ? nitro.default : nitro

  if (typeof nitroApp?.fetch !== 'function') {
    throw new Error('Unable to find TanStack Start Nitro app')
  }

  return {
    type: 'web',
    handler: (request) => nitroApp.fetch(request),
  }
}
