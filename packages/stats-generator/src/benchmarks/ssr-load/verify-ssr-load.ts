import {
  frameworksConfig,
  type FrameworkConfig,
} from '@framework-performance/results/frameworks-config'
import { startSSRLoadServer } from './server.ts'
import { getSSRLoadPath } from '../../measurements/ssr-load-config.ts'
import { validateSSRLoadTableResponse } from './verify-table.ts'

// Validate production builds without measuring or writing benchmark results.
process.env.HOST = '127.0.0.1'
process.env.PORT = '3003'
const selected = process.argv.slice(2)
const frameworks: FrameworkConfig[] = frameworksConfig
for (const framework of frameworks) {
  const { app, measurements } = framework
  if (!app || !measurements.includes('ssrLoad')) continue
  if (selected.length && !selected.includes(framework.name)) continue
  const stop = await startSSRLoadServer(
    app,
    getSSRLoadPath(framework, 'ssrLoad'),
    validateSSRLoadTableResponse,
  )
  try {
    const kinds = measurements.includes('ssrLoadRouterLinks')
      ? (['ssrLoad', 'ssrLoadRouterLinks'] as const)
      : (['ssrLoad'] as const)
    for (const kind of kinds) {
      const path = getSSRLoadPath(framework, kind)
      const response = await fetch(`http://127.0.0.1:3003${path}`, {
        headers: { Accept: 'text/html' },
      })
      if (!response.ok)
        throw new Error(`${app.package} ${path}: HTTP ${response.status}`)
      await validateSSRLoadTableResponse(response)
      console.info(
        `✓ ${app.package} ${path}: 1,000 rows, three columns, UUID data, View → links and detail destinations`,
      )
    }
  } finally {
    await stop()
  }
}
