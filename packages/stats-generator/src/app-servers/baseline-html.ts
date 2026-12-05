import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { testData } from '../../../testdata/src/ssr.ts'
import {
  renderBaselineDetailHtml,
  renderBaselineHtml,
  renderInitialLoadHtml,
} from '../benchmarks/shared/baseline-html.ts'
import { getHost, getPort, registerShutdown } from './common.ts'

const HOST = getHost()
const PORT = getPort()

const initialLoadCss = readFileSync(
  new URL('../../../testdata/src/initial-load.css', import.meta.url),
  'utf-8',
)

// The table rows link to /server-side-rendered/<uuid>.
const detailPath = new RegExp(
  `^${measurementsConfig.ssrLighthouse.path}/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$`,
  'i',
)

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')
  const detailId = pathname.match(detailPath)?.[1]

  // Serve each path a measurement requests; anything else is a 404.
  let html: string
  switch (pathname) {
    case measurementsConfig.ssrLoad.path:
      html = renderBaselineHtml(await testData())
      break
    case measurementsConfig.ssrInitialLoad.path:
      html = renderInitialLoadHtml(initialLoadCss)
      break
    default:
      if (detailId) {
        html = renderBaselineDetailHtml(detailId)
        break
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
      return
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(html)
}).listen(PORT, HOST, () => {
  console.log(`Ready at http://${HOST}:${PORT}`)
})

registerShutdown(server)
