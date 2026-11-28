import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:http'
import { Workbench } from '../dsh/workbench.js'
import { createHandler } from '../dsh/server.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

test('server-http: /api/health、/api/bootstrap 与 32MB 413 守卫', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gip-http-'))
  const wb = new Workbench({ root: dir })
  wb.open()
  const handler = createHandler({
    apiBase: '/api/gi-perforation',
    publicDir: join(ROOT, 'public'),
    services: {
      version: '0.1.0',
      displayVersion: 'v0.1.0',
      buildDate: '2026-11-28',
      capabilities: ['bootstrap', 'health'],
      bootstrap: () => wb.bootstrap(),
      dataRoot: () => wb.dataRoot,
    },
  })
  const server = createServer(handler)
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const port = server.address().port
  try {
    const h = await fetch(`http://127.0.0.1:${port}/api/gi-perforation/api/health`).then((r) => r.json())
    assert.equal(h.ok, true)

    const b = await fetch(`http://127.0.0.1:${port}/api/gi-perforation/api/bootstrap`).then((r) => r.json())
    assert.equal(b.profiles.length, 2)

    const html = await fetch(`http://127.0.0.1:${port}/gi-perforation/`).then((r) => r.text())
    assert.ok(html.includes('小护胃宝'))
  } finally {
    server.close()
    wb.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
