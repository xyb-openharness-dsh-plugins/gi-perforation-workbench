import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function loadTrialMatch() {
  const code = readFileSync(join(ROOT, 'prototypes/v0.1/trial-match.js'), 'utf8')
  const sandbox = { window: {} }
  runInNewContext(code, sandbox)
  return sandbox.window.TrialMatch
}

test('trial-match: 健康志愿者与预防性疫苗硬性排除 pct:0, tier:硬性条件不满足', () => {
  const tm = loadTrialMatch()
  const hv = tm.matchTrial({
    title: 'Healthy Volunteer Phase 1 Study of GI Agent',
    conditions: ['Healthy Volunteers'],
    studyType: 'INTERVENTIONAL',
    overallStatus: 'RECRUITING',
    healthyVolunteers: true,
  }, {})
  assert.equal(hv.pct, 0)
  assert.equal(hv.tier, '硬性条件不满足')

  const vac = tm.matchTrial({
    title: 'Preventive Vaccine Immunogenicity Trial in Adults',
    conditions: ['Preventive Vaccine'],
    studyType: 'INTERVENTIONAL',
    overallStatus: 'RECRUITING',
    primaryPurpose: 'PREVENTION',
  }, {})
  assert.equal(vac.pct, 0)
  assert.equal(vac.tier, '硬性条件不满足')

  const ok = tm.matchTrial({
    title: '腹腔感染及消化道穿孔修补术后 PCT 指导抗感染降阶梯研究',
    conditions: ['Gastrointestinal Perforation'],
    studyType: 'INTERVENTIONAL',
    overallStatus: 'RECRUITING',
    hasChinaSite: true,
    isGiPerforationSpecific: true,
  }, { type: 'interventional', region: 'china' })
  assert.equal(ok.pct, 100)
  assert.equal(ok.tier, '字段都对得上')
})
