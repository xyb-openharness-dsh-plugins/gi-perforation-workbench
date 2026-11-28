import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Workbench } from '../dsh/workbench.js'
import { filterPublicRecords } from '../lib/privacy.mjs'

test('privacy: 三出口隔离强制过滤 is_private=1 记录', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gip-priv-'))
  const wb = new Workbench({ root: dir })
  try {
    wb.open()
    wb.addRecord({ kind: 'feeling', profileKey: 'gip-a', payload: { topic: '秘密', body: '仅本人可见焦虑', private: true } })
    const raw = wb.bootstrapForExit('raw')
    const exported = wb.bootstrapForExit('export')
    const rawA = raw.profiles.find((p) => p.id === 'gip-a')
    const expA = exported.profiles.find((p) => p.id === 'gip-a')
    assert.ok(rawA.feelings.length >= 2)
    assert.equal(expA.feelings.length, 0)
    assert.ok(expA.privateCount >= 2)

    const mixed = [{ id: 1, is_private: 1 }, { id: 2, is_private: 0 }, { id: 3, private: true }]
    assert.deepEqual(filterPublicRecords(mixed).map((x) => x.id), [2])
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
