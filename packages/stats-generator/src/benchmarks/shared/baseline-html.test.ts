import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { respondBaselineHtml } from './baseline-html.ts'
import { verifySSRLoadTable } from '../ssr-load/verify-table.ts'

test('baseline serves the SSR table on the load path', async () => {
  const response = await respondBaselineHtml(measurementsConfig.ssrLoad.path)
  assert.equal(response.status, 200)
  assert.match(response.contentType, /^text\/html/)
  verifySSRLoadTable(response.body)
})

test('baseline serves the three-card page with the shared stylesheet on the initial load path', async () => {
  const response = await respondBaselineHtml(
    `${measurementsConfig.ssrInitialLoad.path}?cache=1`,
  )
  assert.equal(response.status, 200)
  assert.match(response.contentType, /^text\/html/)
  assert.doesNotMatch(response.body, /<table/)
  assert.equal(response.body.match(/class="performance-card"/g)?.length, 3)
  const css = readFileSync(
    new URL('../../../../testdata/src/initial-load.css', import.meta.url),
    'utf-8',
  )
  assert.ok(response.body.includes(`<style>${css}</style>`))
})

test('baseline serves a detail page for each table row link', async () => {
  const table = await respondBaselineHtml(measurementsConfig.ssrLighthouse.path)
  const href = table.body.match(/<a href="([^"]+)">View →<\/a>/)?.[1]
  assert.ok(href)
  const response = await respondBaselineHtml(href)
  assert.equal(response.status, 200)
  assert.match(response.contentType, /^text\/html/)
  const id = href.split('/').at(-1)
  assert.ok(response.body.includes(`<p id="detail-id">${id}</p>`))
})

test('baseline returns 404 for paths no measurement uses', async () => {
  for (const path of [
    '/',
    '/server-side-rendered-plain-links',
    '/server-side-rendered/not-an-id',
    '/server-side-rendered/',
    '/missing',
  ]) {
    const response = await respondBaselineHtml(path)
    assert.equal(response.status, 404, path)
  }
})
