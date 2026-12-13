import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The iPhone app: the same site, built into dist/ and wrapped in a native
 * shell. `npm run ios` builds the site, copies it in and opens Xcode.
 */
const config: CapacitorConfig = {
  appId: 'com.crumbsup.app',
  appName: 'Crumbs Up',
  webDir: 'dist',
  ios: {
    // The page draws its own safe-area padding (viewport-fit=cover).
    contentInset: 'never',
    backgroundColor: '#faf4e8',
  },
  plugins: {
    // Live updates (src/lib/live-update): the app fetches newer web files from
    // crumbs-up.com itself. The plugin's own update service is switched off,
    // and so are its reports to its maker: nothing goes anywhere but
    // crumbs-up.com and Apple's App Store lookup.
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: '',
      statsUrl: '',
      channelUrl: '',
      // After a switch, open on the screen the person was on.
      keepUrlPathAfterReload: true,
      // Downloads must be https, except in a simulator test against this computer
      // (LIVE_UPDATE_TEST=1 npx cap sync ios).
      httpsOnly: !process.env.LIVE_UPDATE_TEST,
    },
  },
}

export default config
