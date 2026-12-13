// Packages the built site for the iPhone app's live updates (src/lib/live-update).
// Run after `npm run build`, with BUNDLE_VERSION set to the same value the build
// used. Writes, inside dist/ so the deploy serves them from crumbs-up.com:
//
//   app/bundle-<version>.zip   the built site, which the app downloads
//   app/latest.json            { version, url, checksum, minNative }
//
//   BUNDLE_VERSION=abc1234 node scripts/live-update-bundle.mjs
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { zipSync } from 'fflate'

// The oldest version of the iPhone app (the native shell, its version in
// Xcode) these web files still work in. Raise it in the same change that
// makes the site need something only a newer app has, such as a new native
// plugin; apps older than this then wait for their App Store update.
const MIN_NATIVE = '1.0'

const ORIGIN = process.env.LIVE_UPDATE_ORIGIN ?? 'https://crumbs-up.com'
const version = process.env.BUNDLE_VERSION
if (!version || !/^[\w.-]+$/.test(version)) {
  console.error('Set BUNDLE_VERSION to the version the build was made with.')
  process.exit(1)
}

const dist = 'dist'
// Not part of the app: its own output, and the deploy's copies for deep links.
const skip = new Set(['app', '404.html', 'privacy'])
const files = {}
function add(dir) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue
    const path = join(dir, name)
    const inside = relative(dist, path)
    if (dir === dist && skip.has(name)) continue
    if (statSync(path).isDirectory()) add(path)
    else files[inside.split('\\').join('/')] = readFileSync(path)
  }
}
add(dist)
if (!files['index.html']) {
  console.error('dist/index.html is missing: run `npm run build` first.')
  process.exit(1)
}

const zip = zipSync(files, { level: 6 })
const checksum = createHash('sha256').update(zip).digest('hex')
const zipName = `bundle-${version}.zip`
mkdirSync(join(dist, 'app'), { recursive: true })
writeFileSync(join(dist, 'app', zipName), zip)
const manifest = { version, url: `${ORIGIN}/app/${zipName}`, checksum, minNative: MIN_NATIVE }
writeFileSync(join(dist, 'app', 'latest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

console.log(
  `› ${Object.keys(files).length} files, ${(zip.length / 1e6).toFixed(1)} MB → dist/app/${zipName}`,
)
console.log(`› dist/app/latest.json: ${JSON.stringify(manifest)}`)
