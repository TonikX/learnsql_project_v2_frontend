import { afterEach, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'
import { packageSourceMaps } from './package-source-maps.mjs'

const created = []
afterEach(() => {
  for (const dir of created.splice(0)) {
    if (!path.resolve(dir).startsWith(path.join(os.tmpdir(), 'glitchtip-map-test-'))) throw Error('Invalid cleanup path')
    fs.rmSync(dir, { recursive: true })
  }
})
it('creates a deterministic release bundle with linked source/map debug IDs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glitchtip-map-test-')); created.push(dir)
  fs.mkdirSync(path.join(dir, 'assets'))
  fs.writeFileSync(path.join(dir, 'assets/a.js'), 'throw Error("example")')
  fs.writeFileSync(path.join(dir, 'assets/a.js.map'), JSON.stringify({ debug_id: 'bb61ce01-b975-48c1-a1e8-ab03b1bdb350' }))
  const release = 'learnsql-frontend@' + 'a'.repeat(40)
  const zip = packageSourceMaps(dir, 'learnsql', release)
  expect(zip).toEqual(packageSourceMaps(dir, 'learnsql', release))
  const files = unzipSync(zip)
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  expect(manifest.release).toBe(release)
  expect(manifest.files['assets/a.js'].headers.sourcemap).toBe('a.js.map')
  expect(manifest.files['assets/a.js.map'].type).toBe('source_map')
  expect(strFromU8(files['assets/a.js'])).toBe('throw Error("example")')
})
it('refuses an empty dist instead of reporting upload success', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glitchtip-map-test-')); created.push(dir)
  expect(() => packageSourceMaps(dir, 'learnsql', 'learnsql-frontend@'+'a'.repeat(40))).toThrow('No source maps')
})
