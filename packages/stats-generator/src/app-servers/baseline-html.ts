import { createServer } from 'node:http'
import { respondBaselineHtml } from '../benchmarks/shared/baseline-html.ts'
import { getHost, getPort, registerShutdown } from './common.ts'

const HOST = getHost()
const PORT = getPort()

const server = createServer(async (req, res) => {
  const { status, contentType, body } = await respondBaselineHtml(
    req.url ?? '/',
  )

  res.writeHead(status, { 'Content-Type': contentType })
  res.end(body)
}).listen(PORT, HOST, () => {
  console.log(`Ready at http://${HOST}:${PORT}`)
})

registerShutdown(server)
