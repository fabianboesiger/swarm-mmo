import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { DEFAULT_LOCALE, LOCALES } from './src/ssr/i18n/locales'
import { ANALYTICS_INLINE } from './src/ssr/analytics'

const expressPort = process.env.VITE_TEST_EXPRESS_PORT || '8080';
const spacetimePort = process.env.VITE_SPACETIMEDB_URL
  ? new URL(process.env.VITE_SPACETIMEDB_URL.replace('ws://', 'http://')).port || '3000'
  : '3000';

// Every non-default locale serves its pages under its own prefix, and those pages are
// rendered by Express. Built from LOCALES rather than listed, so publishing a language
// does not leave `npm run dev` 404ing on it.
//
// A regex key, so /de matches /de and /de/... but not a path that merely starts with
// those two letters.
const localeProxies = Object.fromEntries(
  LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => [
    `^/${locale}(/|$)`,
    { target: `http://localhost:${expressPort}`, changeOrigin: true },
  ]),
);

// The Google tag, injected into index.html rather than written there, so the SPA shell and
// the server-rendered pages share one snippet (src/ssr/analytics.ts) and cannot drift on
// the measurement ID or on which hosts report.
const analytics = (): Plugin => ({
  name: 'swarm-analytics',
  transformIndexHtml: () => [
    { tag: 'script', children: ANALYTICS_INLINE, injectTo: 'head' as const },
  ],
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), analytics()],
  test: {
    // `tests/server/**` holds node-level tests that drive the Express process itself. They
    // live here rather than under Playwright because they speak raw TCP to the proxy and
    // never open a browser; see the matching `testIgnore` in playwright.config.ts.
    include: ['src/**/*.test.ts', 'tests/helpers/**/*.test.ts', 'tests/server/**/*.test.ts'],
    // The proxy test spawns a server and waits for a real sweep, which is past vitest's 5s
    // default. Only that file needs it, but a per-file timeout cannot be set from here.
    testTimeout: 30_000,
  },
  server: {
    proxy: {
      '/api': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      // Server-rendered crawlable pages live on the Express server. Proxy them in
      // dev so the Help button (opens /wiki) and these URLs work with `npm run dev`.
      '/wiki': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      '/leaderboard': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      '/patch-notes': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      '/space-strategy-games': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      '/sitemap.xml': {
        target: `http://localhost:${expressPort}`,
        changeOrigin: true,
      },
      '/v1': {
        target: `http://localhost:${spacetimePort}`,
        changeOrigin: true,
        ws: true,
      },
      ...localeProxies,
    },
  },
})
