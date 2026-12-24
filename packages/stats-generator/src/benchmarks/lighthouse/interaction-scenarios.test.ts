import assert from 'node:assert/strict'
import { test } from 'node:test'
import { interactionScenarios } from './interaction-scenarios.ts'

test('first-row navigation warms the supplied list route and SSR detail route', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response())
  const url = 'http://localhost:3000/custom-table'
  const scenario = interactionScenarios['first-row-detail-navigation']

  await scenario('csr').warmUp(url)
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [url] }) => url),
    [url],
  )

  fetch.mock.resetCalls()
  await scenario('ssr').warmUp(url)
  const urls = fetch.mock.calls.map(({ arguments: [url] }) => url)
  assert.equal(urls.length, 2)
  assert.equal(urls[0], url)
  assert.ok(String(urls[1]).startsWith(`${url}/`))
  assert.match(
    String(urls[1]).slice(url.length + 1),
    /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/,
  )
})
