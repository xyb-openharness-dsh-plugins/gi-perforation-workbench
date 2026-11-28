import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { expected } from '../scripts/migrate-public.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

test('ui-parity: prototypes/v0.1 与 public 同源且离散指标使用 chartMode:dots', () => {
  for (const f of ['demo-data.js', 'trial-match.js', 'style.css', 'primer-data.js']) {
    const a = readFileSync(join(ROOT, 'prototypes/v0.1', f), 'utf8')
    const b = readFileSync(join(ROOT, 'public', f), 'utf8')
    assert.equal(a, b, `public/${f} 应与 prototypes/v0.1/${f} 保持一致`)
  }
  assert.equal(readFileSync(join(ROOT, 'public/index.html'), 'utf8'), expected('index.html'))
  assert.equal(readFileSync(join(ROOT, 'public/app.js'), 'utf8'), expected('app.js'))

  const demoCode = readFileSync(join(ROOT, 'public/demo-data.js'), 'utf8')
  const sandbox = { window: {} }
  runInNewContext(demoCode, sandbox)
  const defs = sandbox.window.DEMO_DATA.METRIC_DEFS
  const pain = defs.find((d) => d.key === 'PAIN_NRS')
  const drain = defs.find((d) => d.key === 'DRAIN_GAS_NODE')
  assert.equal(pain.chartMode, 'dots')
  assert.equal(drain.chartMode, 'dots')
})
