import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStore, closeStore, migrate, tableNames } from '../lib/db.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

test('schema: 0001_initial.sql 与 schema.sql 逐字节一致且含 17 张表、零判读列', () => {
  const initSql = readFileSync(join(ROOT, 'schema/0001_initial.sql'), 'utf8')
  const fullSql = readFileSync(join(ROOT, 'schema/schema.sql'), 'utf8')
  assert.equal(initSql, fullSql, 'schema.sql 必须与 0001_initial.sql 逐字节一致')

  const db = openStore(':memory:')
  try {
    const tables = tableNames(db)
    assert.equal(tables.length, 17, `应有 17 张表，实际 ${tables.length}: ${tables.join(',')}`)
    assert.ok(tables.includes('gip_episodes'))
    assert.ok(tables.includes('treatment_courses'))

    const forbidden = /\b(diagnosis|risk_level|eligible|suitability|verdict|perforation_confirmed)\b/i
    for (const t of tables) {
      const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name)
      for (const c of cols) {
        assert.ok(!forbidden.test(c), `表 ${t} 不得包含判读列 ${c}`)
      }
    }

    const second = migrate(db)
    assert.equal(second.ran, 0, '重复 migrate 应幂等跳过')
  } finally {
    closeStore(db)
  }
})
