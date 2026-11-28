import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Workbench } from '../dsh/workbench.js'
import { saveMineruToken, resolveMineruToken } from '../dsh/mineru.js'

test('mineru: 0600 Token 落盘、文件优先于环境变量、抽取候选与重复冲突分流', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gip-mineru-'))
  const tokenFile = join(dir, 'mineru-token')
  const wb = new Workbench({ root: dir, tokenFile })
  try {
    const saved = saveMineruToken('test-secret-token-1234', { tokenFile })
    assert.equal(saved.saved, true)
    const mode = statSync(tokenFile).mode & 0o777
    assert.equal(mode, 0o600)
    const resolved = resolveMineruToken({ env: { MINERU_TOKEN: 'env-token' }, tokenFile })
    assert.equal(resolved.source, 'file')
    assert.equal(resolved.token, 'test-secret-token-1234')

    wb.open()
    const imp = wb.mineruImport({ profileKey: 'gip-a', files: [{ name: 'lab.txt', size: 120 }] })
    const ext = wb.mineruExtractLocal({ batchRowId: imp.batchRowId, name: 'lab.txt', text: '2026-11-28\n血乳酸: 2.8 mmol/L\n白蛋白: 31.2 g/L' })
    assert.equal(ext.candidates.length, 2)

    const ver1 = wb.mineruVerify({ profileKey: 'gip-a', acceptIds: ext.candidates.map((c) => c.candidateId) })
    assert.equal(ver1.accepted.length, 2)

    const imp2 = wb.mineruImport({ profileKey: 'gip-a', files: [{ name: 'lab2.txt', size: 120 }] })
    const ext2 = wb.mineruExtractLocal({ batchRowId: imp2.batchRowId, name: 'lab2.txt', text: '2026-11-28\n血乳酸: 2.8 mmol/L' })
    const ver2 = wb.mineruVerify({ profileKey: 'gip-a', acceptIds: ext2.candidates.map((c) => c.candidateId) })
    assert.equal(ver2.conflicts.length, 1)
  } finally {
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
