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

    const delRes = wb.deleteSubject(created.profileKey)
    assert.equal(delRes.ok, true)
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
