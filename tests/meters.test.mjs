import { test } from 'node:test'
import assert from 'node:assert/strict'
import { db, monitor } from '../src/meters.ts'

test('meter calibration and silence floor', () => {
  assert.equal(db(0), -60)
  assert.equal(db(0.1), -20)
  assert.equal(db(1), 0)
  assert.ok(db(1.01) > 0)
})
test('stereo peaks stay independent and all clip flags hold for one second', () => {
  const levels = [0.25, 0.5, 0.125, 0.0625, 0.5, 0.75]
  const bus = { connect() {} }
  let i = 0
  const ctx = {
    currentTime: 1,
    createGain: () => bus,
    createChannelSplitter: () => bus,
    createAnalyser() {
      const channel = i++
      return {
        getFloatTimeDomainData(data) {
          data[2] = -levels[channel]
        },
      }
    },
  }
  const { read } = monitor(ctx, bus)
  assert.deepEqual(read(), { A: 0.5, B: 0.125, Master: 0.75 })
  levels[1] = 1
  levels[2] = 1.1
  levels[5] = 1
  assert.ok(Object.values(read()).every((v) => v >= 1))
  levels.fill(0)
  ctx.currentTime = 1.95
  assert.ok(Object.values(read()).every((v) => v >= 1))
  ctx.currentTime = 2.01
  assert.ok(Object.values(read()).every((v) => v < 1))
})
