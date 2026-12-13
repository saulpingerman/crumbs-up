/// <reference types="vite/client" />

/** Injected by Vite from package.json. */
declare const __APP_VERSION__: string
/**
 * Which build of the site this is: the commit it was built from (vite.config.ts).
 * The iPhone app compares it with crumbs-up.com/app/latest.json.
 */
declare const __BUNDLE_VERSION__: string

interface ImportMetaEnv {
  /** Override where the cookie-finder model is downloaded from (to self-host it). */
  readonly VITE_COOKIE_FINDER_MODEL_URL?: string
  /** The same for the smaller model that spots where the cookie is. */
  readonly VITE_COOKIE_SPOTTER_MODEL_URL?: string
  /** Supabase project URL. Accounts and sync are switched on when this and the key are set. */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase publishable key (`sb_publishable_…`). Public by design. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  /** Where the iPhone app looks for newer web files. Defaults to crumbs-up.com/app/latest.json. */
  readonly VITE_LIVE_UPDATE_URL?: string
  /** Test builds of the iPhone app: fetch newer files without waiting for the App Store. */
  readonly VITE_LIVE_UPDATE_TEST?: string
}
