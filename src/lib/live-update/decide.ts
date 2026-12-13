/**
 * Whether the iPhone app should fetch a newer copy of its web files, worked
 * out from what crumbs-up.com says is newest (the manifest), what the app is
 * running, and what the App Store has released. Kept free of the plugin so
 * it can be tested on its own.
 */

/** `app/latest.json` on crumbs-up.com, written by scripts/live-update-bundle.mjs. */
export interface Manifest {
  /** The commit the files were built from. */
  version: string
  /** Where the zip of the built site is. */
  url: string
  /** SHA-256 of the zip, in hex. */
  checksum: string
  /** The oldest app version (the native shell) these files work in. */
  minNative: string
}

export function parseManifest(data: unknown): Manifest | null {
  const value = typeof data === 'string' ? safeJson(data) : data
  if (typeof value !== 'object' || value === null) return null
  const { version, url, checksum, minNative } = value as Record<string, unknown>
  if (
    typeof version !== 'string' ||
    !version ||
    typeof url !== 'string' ||
    !/^(https:\/\/|http:\/\/(127\.0\.0\.1|localhost)[:/])/.test(url) ||
    typeof checksum !== 'string' ||
    !/^[0-9a-f]{64}$/.test(checksum) ||
    typeof minNative !== 'string'
  ) {
    return null
  }
  return { version, url, checksum, minNative }
}

/** The version the App Store has released, from Apple's lookup answer. */
export function storeVersion(data: unknown): string | null {
  const value = typeof data === 'string' ? safeJson(data) : data
  const results = (value as { results?: { version?: unknown }[] } | null)?.results
  const version = results?.[0]?.version
  return typeof version === 'string' ? version : null
}

/** Compare "1.2" with "1.10.0", number by number; missing parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.split('.').map((n) => Number.parseInt(n, 10) || 0)
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

export type Decision =
  { fetch: true } | { fetch: false; why: 'current' | 'needs-newer-app' | 'not-released' }

/**
 * - Already running these files: nothing to do.
 * - The files need a newer app (a plugin it doesn't have): wait for the App
 *   Store update instead.
 * - This app version isn't on the App Store yet: it is in review, or in
 *   TestFlight. Reviewers must see the files Apple was sent, so nothing is
 *   fetched until the version is released. Not knowing counts as no.
 */
export function decide(
  manifest: Manifest,
  running: string,
  native: string,
  released: string | null,
): Decision {
  if (manifest.version === running) return { fetch: false, why: 'current' }
  if (compareVersions(native, manifest.minNative) < 0)
    return { fetch: false, why: 'needs-newer-app' }
  if (released === null || compareVersions(released, native) < 0)
    return { fetch: false, why: 'not-released' }
  return { fetch: true }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
