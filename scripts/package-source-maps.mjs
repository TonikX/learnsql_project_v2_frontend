import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { zipSync, strToU8 } from 'fflate'

export function packageSourceMaps(directory, org, release) {
  if (!/^[\w-]+$/.test(org) || !/^learnsql-frontend@[a-f0-9]{40}$/.test(release))
    throw new Error('Invalid organization or release')
  const root = fs.realpathSync(directory)
  const manifest = { org, release, files: {} }
  const entries = {}
  let total = 0
  for (const relative of fs.readdirSync(root, { recursive: true }).sort()) {
    if (!relative.endsWith('.js.map')) continue
    const mapPath = path.join(root, relative)
    const map = JSON.parse(fs.readFileSync(mapPath, 'utf8'))
    const id = map.debug_id || map.debugId
    if (!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) throw new Error('Missing debug ID')
    for (const [file, type] of [[mapPath, 'source_map'], [mapPath.slice(0, -4), 'minified_source']]) {
      const actual = fs.realpathSync(file)
      if (!actual.startsWith(root + path.sep)) throw new Error('Artifact escapes dist')
      const name = path.relative(root, file).split(path.sep).join('/')
      const data = fs.readFileSync(file)
      total += data.length
      if (total > 64 * 1024 * 1024) throw new Error('Bundle exceeds 64 MiB')
      entries[name] = [data, { mtime: new Date(1980, 0, 1) }]
      const headers = { 'debug-id': id }
      if (type === 'minified_source') headers.sourcemap = path.basename(mapPath)
      manifest.files[name] = { url: '~/' + name, type, headers }
    }
  }
  if (!Object.keys(manifest.files).length) throw new Error('No source maps found')
  entries['manifest.json'] = [strToU8(JSON.stringify(manifest)), { mtime: new Date(1980, 0, 1) }]
  return zipSync(entries, { level: 6 })
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  fs.writeFileSync(process.argv[3], packageSourceMaps(process.argv[2],
    process.env.GLITCHTIP_ORG || 'learnsql', process.env.VITE_SENTRY_RELEASE || ''))
}
