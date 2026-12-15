import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeChange, getRank, getVersionChange } from './overview.ts'

test('getVersionChange compares latest with previous version', () => {
  assert.deepEqual(
    getVersionChange([
      { name: '1.0.0', value: 5 },
      { name: '1.1.0', value: 10 },
      { name: '1.2.0', value: 8 },
    ]),
    { percent: -20, previousVersion: '1.1.0' },
  )
})

test('getVersionChange: single version', () => {
  assert.equal(getVersionChange([{ name: '2.0.0', value: 3 }]), null)
  assert.equal(getVersionChange([]), null)
})

test('getVersionChange: null or zero previous, or null latest', () => {
  assert.equal(
    getVersionChange([
      { name: 'a', value: null },
      { name: 'b', value: 3 },
    ]),
    null,
  )
  assert.equal(
    getVersionChange([
      { name: 'a', value: 0 },
      { name: 'b', value: 3 },
    ]),
    null,
  )
  assert.equal(
    getVersionChange([
      { name: 'a', value: 3 },
      { name: 'b', value: undefined },
    ]),
    null,
  )
})

test('getRank: lower is better', () => {
  const entries = [
    { name: 'A', value: 1 },
    { name: 'B', value: 2 },
    { name: 'C', value: 3 },
  ]
  assert.deepEqual(getRank('B', entries), { rank: 2, total: 3 })
  assert.deepEqual(getRank('A', entries), { rank: 1, total: 3 })
})

test('getRank: ties share a rank', () => {
  const entries = [
    { name: 'A', value: 2 },
    { name: 'B', value: 2 },
    { name: 'C', value: 1 },
    { name: 'D', value: 5 },
  ]
  assert.deepEqual(getRank('A', entries), { rank: 2, total: 4 })
  assert.deepEqual(getRank('B', entries), { rank: 2, total: 4 })
  assert.deepEqual(getRank('D', entries), { rank: 4, total: 4 })
})

test('getRank: unknown name', () => {
  assert.equal(getRank('Z', [{ name: 'A', value: 1 }]), null)
})

const change = (percent: number) =>
  describeChange({ percent, previousVersion: 'x' })

test('describeChange', () => {
  assert.deepEqual(change(-20), { direction: 'better', percentText: '20%' })
  assert.deepEqual(change(3.4), { direction: 'worse', percentText: '3%' })
  assert.deepEqual(change(-0.5), { direction: 'better', percentText: '1%' })
})

test('describeChange: rounds to no change', () => {
  assert.deepEqual(change(0), { direction: 'same', percentText: 'No change' })
  assert.deepEqual(change(0.3), { direction: 'same', percentText: 'No change' })
  assert.deepEqual(change(-0.4), {
    direction: 'same',
    percentText: 'No change',
  })
})
