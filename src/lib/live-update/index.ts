/**
 * Live updates for the iPhone app. The app ships with its own copy of the
 * site; this keeps that copy current between App Store updates. It looks at
 * crumbs-up.com/app/latest.json, quietly fetches newer files, and switches
 * to them the next time the app is closed or left for a while, so nobody is
 * interrupted mid-rating. Nothing is shown on screen.
 *
 * Only the web files are replaced. Anything that needs the native shell
 * changed still goes through the App Store (see `minNative` in the manifest).
 * Loaded only inside the app; the website never imports it.
 */
import { CapacitorHttp } from '@capacitor/core'
import { CapacitorUpdater } from '@capgo/capacitor-updater'
import { decide, parseManifest, storeVersion } from './decide'

const MANIFEST_URL = import.meta.env.VITE_LIVE_UPDATE_URL || 'https://crumbs-up.com/app/latest.json'
/** Apple's public lookup: which version of the app the App Store has released. */
const STORE_URL = 'https://itunes.apple.com/lookup?bundleId=com.crumbsup.app&country=us'
/** A test build fetches regardless of the App Store, and looks every time. */
const TEST = Boolean(import.meta.env.VITE_LIVE_UPDATE_TEST)
const LOOK_EVERY = TEST ? 0 : 60 * 60 * 1000
/** Switch over after the app has been closed, or away for more than this. */
const AWAY_MS = 10 * 60 * 1000

let lastLook = 0
let looking = false

export async function startLiveUpdates(): Promise<void> {
  // First of all: tells the plugin these files started fine. Without it, it
  // takes them for broken and goes back to the previous ones.
  await CapacitorUpdater.notifyAppReady()
  if (TEST) await testMarker()
  void look()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void look()
  })
}

async function getJson(url: string): Promise<unknown> {
  // Native, so neither server has to allow the app's origin.
  const response = await CapacitorHttp.get({ url, headers: { Accept: 'application/json' } })
  if (response.status !== 200) throw new Error(`${url} answered ${response.status}`)
  return response.data
}

async function look(): Promise<void> {
  if (looking || Date.now() - lastLook < LOOK_EVERY) return
  looking = true
  lastLook = Date.now()
  try {
    const manifest = parseManifest(await getJson(MANIFEST_URL))
    if (!manifest) return
    const { native } = await CapacitorUpdater.current()
    const released = TEST ? native : storeVersion(await getJson(STORE_URL).catch(() => null))
    const decision = decide(manifest, __BUNDLE_VERSION__, native, released)
    if (TEST) console.log('[live-update]', __BUNDLE_VERSION__, '→', manifest.version, decision)
    if (!decision.fetch) return

    // Already waiting to be switched to: leave it be. Queuing it again would
    // start its wait over, and it would never get its turn.
    const queued = await CapacitorUpdater.getNextBundle()
    if (queued?.version === manifest.version && queued.status !== 'error') return

    // Fetched on an earlier look but not queued: no need to fetch it again.
    const { bundles } = await CapacitorUpdater.list()
    const fetched = bundles.find(
      (b) => b.version === manifest.version && (b.status === 'success' || b.status === 'pending'),
    )
    const bundle =
      fetched ??
      (await CapacitorUpdater.download({
        url: manifest.url,
        version: manifest.version,
        checksum: manifest.checksum,
      }))
    await CapacitorUpdater.next({ id: bundle.id })
    await CapacitorUpdater.setMultiDelay({
      conditionMode: 'or',
      delayConditions: [{ kind: 'kill' }, { kind: 'background', value: String(AWAY_MS) }],
    })
  } catch (error) {
    // No connection, a deploy half done: the next look tries again.
    console.warn('Live update check failed', error)
  } finally {
    looking = false
  }
}

/** Test builds only: shows which files are running, and that saved data survives a switch. */
async function testMarker(): Promise<void> {
  const key = 'crumbs-up:live-update-test'
  const before = localStorage.getItem(key)
  if (!before) localStorage.setItem(key, `written by ${__BUNDLE_VERSION__}`)
  // The same in the journal's database, where the cookies are.
  const { db } = await import('@/lib/db/db')
  const saved = await db.wantToGo.get('live-update-test')
  if (!saved) {
    await db.wantToGo.put({
      id: 'live-update-test',
      name: `Saved by ${__BUNDLE_VERSION__}`,
      street: '',
      city: '',
      state: '',
      lat: 0,
      lng: 0,
      addedAt: Date.now(),
    })
  }
  console.log(
    '[live-update] running',
    __BUNDLE_VERSION__,
    '| localStorage:',
    before ?? 'none yet',
    '| database:',
    saved?.name ?? 'none yet',
  )
}
