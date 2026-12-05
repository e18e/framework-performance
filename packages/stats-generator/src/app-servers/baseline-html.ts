import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { testData } from '../../../testdata/src/ssr.ts'
import {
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

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost')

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
