import test from 'node:test'
import assert from 'node:assert/strict'
import { balancedRight } from '../src/balance.ts'

test('balance accounts for spacing, avoids empty columns and respects the held panel', () => {
  const order = ['a', 'b', 'c', 'd']
  const sizes = new Map([
    ['a', 340],
    ['b', 100],
    ['c', 100],
    ['d', 100],
  ])
  assert.deepEqual(balancedRight(order, [], sizes, 20), ['a'])
  assert.deepEqual(balancedRight(order, order, sizes, 20, 'b'), ['b', 'c', 'd'])
  sizes.set('a', 100)
  assert.deepEqual(balancedRight(order, ['a', 'c'], sizes, 20), ['a', 'c'])
  assert.deepEqual(balancedRight(order.slice(0, 2), [], sizes, 20, 'a'), ['b'])
  assert.deepEqual(balancedRight(['a'], [], sizes, 20), [])
})
