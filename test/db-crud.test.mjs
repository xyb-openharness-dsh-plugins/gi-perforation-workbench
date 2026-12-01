import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Workbench } from '../dsh/workbench.js'

test('db-crud: 双合成档案播种、新建档案、写入记录与删除闭环', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gip-crud-'))
  const wb = new Workbench({ root: dir })
  try {
    wb.open()
    const boot = wb.bootstrap()
    assert.equal(boot.profiles.length, 2)
    assert.equal(boot.profiles[0].id, 'gip-a')
    assert.equal(boot.profiles[1].id, 'gip-b')

    const created = wb.createSubject({ name: '测试患者', ageYears: 62, antiAngiogenicDrug: '阿帕替尼', daysSinceLastDose: 15 })
    assert.equal(created.ok, true)
    assert.equal(created.profile.episodes.length, 1)

    const labRes = wb.addRecord({ kind: 'lab', profileKey: created.profileKey, payload: { metricKey: 'LACTATE', value: 2.3, unit: 'mmol/L' } })
    assert.equal(labRes.ok, true)

    const hospRes = wb.saveHospital({ profileKey: created.profileKey, name: '示例医院', dept: '胃肠外科' })
    assert.equal(hospRes.ok, true)

    const ehRes = wb.addRecord({ kind: 'emergency_hospitals', profileKey: created.profileKey, payload: { hospitals: [
      { id: 'eh-1', group: 'gi_surg_er', rank: 1, name: '示范胃肠急诊中心', dept: '胃肠急诊外科', doctor: '王主任', phone: '010-12345678', distanceKm: 3.2, capabilityVerified: true, note: '24h 手术组' },
    ] } })
    assert.equal(ehRes.ok, true)
    const scRes = wb.addRecord({ kind: 'unified_score', profileKey: created.profileKey, payload: {
      inputs: { date: '2026-12-01', sbp: 85, delayHours: 30, comorbid: '1', lactate: 4.2, daysSinceAntiVegf: 15 },
      labsToSave: [{ metricKey: 'LACTATE', value: 4.2, date: '2026-12-01' }, { metricKey: 'NOPE', value: 9, date: '2026-12-01' }],
    } })
    assert.equal(scRes.ok, true)
    assert.equal(scRes.savedLabs, 1)
    const sub = wb.bootstrap().profiles.find((x) => x.id === created.profileKey)
    assert.equal(sub.emergencyHospitals.length, 1)
    assert.equal(sub.emergencyHospitals[0].name, '示范胃肠急诊中心')
    assert.equal(sub.scoreInputs.sbp, 85)
    assert.ok(sub.labs.some((l) => l.metricKey === 'LACTATE' && l.value === 4.2))

    const delRes = wb.deleteSubject(created.profileKey)
    assert.equal(delRes.ok, true)
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
