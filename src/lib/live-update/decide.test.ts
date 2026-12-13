import { describe, expect, it } from 'vitest'
import { compareVersions, decide, parseManifest, storeVersion, type Manifest } from './decide'

const manifest: Manifest = {
  version: 'b2c3d4e',
  url: 'https://crumbs-up.com/app/bundle-b2c3d4e.zip',
  checksum: 'a'.repeat(64),
  minNative: '1.0',
}

describe('comparing versions', () => {
  it('goes number by number, with missing parts as 0', () => {
    expect(compareVersions('1.0', '1.0.0')).toBe(0)
    expect(compareVersions('1.10', '1.9')).toBeGreaterThan(0)
    expect(compareVersions('1.0', '1.0.1')).toBeLessThan(0)
    expect(compareVersions('2', '1.99.99')).toBeGreaterThan(0)
  })
})

describe('whether the app fetches newer files', () => {
  it('does nothing when it is already running them', () => {
    expect(decide(manifest, 'b2c3d4e', '1.0.0', '1.0')).toEqual({ fetch: false, why: 'current' })
  })

  it('fetches them once its version is out on the App Store', () => {
    expect(decide(manifest, 'a1b2c3d', '1.0.0', '1.0')).toEqual({ fetch: true })
    // An older app version that is still in use, after a newer one came out.
    expect(decide(manifest, 'a1b2c3d', '1.0.0', '1.1')).toEqual({ fetch: true })
  })

  it('holds while its version is in review or TestFlight, or the store can’t be asked', () => {
    // First release: not on the store at all.
    expect(decide(manifest, 'a1b2c3d', '1.0.0', null)).toEqual({
      fetch: false,
      why: 'not-released',
    })
    // A later version under review while the older one is on the store.
    expect(decide(manifest, 'a1b2c3d', '1.1.0', '1.0')).toEqual({
      fetch: false,
      why: 'not-released',
    })
  })

  it('leaves files that need a newer app to the App Store update', () => {
    expect(decide({ ...manifest, minNative: '1.1' }, 'a1b2c3d', '1.0.0', '1.1')).toEqual({
      fetch: false,
      why: 'needs-newer-app',
    })
  })
})

describe('reading what the servers say', () => {
  it('takes a manifest only when every part of it is there and sensible', () => {
    expect(parseManifest(manifest)).toEqual(manifest)
    expect(parseManifest(JSON.stringify(manifest))).toEqual(manifest)
    expect(parseManifest({ ...manifest, url: 'http://crumbs-up.com/app/x.zip' })).toBeNull()
    // Plain http only from this computer, for testing in the simulator.
    expect(parseManifest({ ...manifest, url: 'http://127.0.0.1:8899/app/x.zip' })).not.toBeNull()
    expect(parseManifest({ ...manifest, checksum: 'not-a-hash' })).toBeNull()
    expect(parseManifest({ ...manifest, version: '' })).toBeNull()
    expect(parseManifest('<html>')).toBeNull()
    expect(parseManifest(null)).toBeNull()
  })

  it('reads the released version from Apple’s lookup, as text or parsed', () => {
    const answer = { resultCount: 1, results: [{ version: '1.0', bundleId: 'com.crumbsup.app' }] }
    expect(storeVersion(answer)).toBe('1.0')
    expect(storeVersion(JSON.stringify(answer))).toBe('1.0')
    expect(storeVersion({ resultCount: 0, results: [] })).toBeNull()
    expect(storeVersion('oops')).toBeNull()
  })
})
