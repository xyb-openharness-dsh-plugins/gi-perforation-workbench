import test from 'node:test'
import assert from 'node:assert/strict'
import { classifyAntiAngiogenicWashout, classifyLactateAlert, classifyPainNrs } from '../lib/thresholds.mjs'

test('thresholds: 抗血管生成洗脱窗、血乳酸与腹痛 NRS 纯函数断言', () => {
  assert.equal(classifyAntiAngiogenicWashout(40, true).level, 'permanent_stop')
  assert.equal(classifyAntiAngiogenicWashout(11, false).level, 'washout_block')
  assert.equal(classifyAntiAngiogenicWashout(28, false).level, 'washout_met')
  assert.equal(classifyAntiAngiogenicWashout(null, false).level, 'unknown')

  assert.equal(classifyLactateAlert(4.2).level, 'critical')
  assert.equal(classifyLactateAlert(2.4).level, 'watch')
  assert.equal(classifyLactateAlert(1.2).level, 'normal')
  assert.equal(classifyLactateAlert(-1).level, 'unknown')

  assert.equal(classifyPainNrs(3, true).level, 'urgent_npo')
  assert.equal(classifyPainNrs(8, false).level, 'urgent_npo')
  assert.equal(classifyPainNrs(5, false).level, 'watch')
  assert.equal(classifyPainNrs(2, false).level, 'mild')
})
