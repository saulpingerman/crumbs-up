import { execSync } from 'node:child_process'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import pkg from './package.json' with { type: 'json' }

// `BASE_PATH` lets the same build run at a domain root (default) or under a
// sub-path such as GitHub Pages' `/<repo>/`. It must start and end with `/`.
const base = process.env.BASE_PATH ?? '/'

/**
 * Which build of the site this is, for the iPhone app's live updates: the
 * commit, as the deploy sets it (BUNDLE_VERSION), or as git says. Files built
 * from uncommitted changes say so, so they never pass for a deployed build.
 */
function bundleVersion(): string {
  if (process.env.BUNDLE_VERSION) return process.env.BUNDLE_VERSION
  const git = (args: string) =>
    execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  try {
    const commit = git('rev-parse --short=7 HEAD')
    return git('status --porcelain') ? `${commit}-local` : commit
  } catch {
    return 'dev'
  }
}

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUNDLE_VERSION__: JSON.stringify(bundleVersion()),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new service worker takes over as soon as it has installed, rather
      // than waiting to be told to. Waiting left phones running a copy of the
      // app hours or days old. When to reload the page is decided in
      // UpdatePrompt, which holds off while someone is rating a cookie.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: base,
        name: 'Crumbs Up · Cookie Ratings',
        short_name: 'Crumbs Up',
        description:
          'A guided cookie-rating journal. Answer a few questions about taste, texture and appearance and get a fair, consistent score for every cookie.',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf4e8',
        theme_color: '#faf4e8',
        categories: ['food', 'lifestyle'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Rate a cookie',
            short_name: 'Rate',
            url: `${base}rate`,
            icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,ico,woff2,json}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
  },
  // The cookie finder runs in a module worker that loads its WebAssembly
  // runtime with a dynamic import.
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test-setup.ts'],
  },
})
