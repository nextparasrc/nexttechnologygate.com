import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import node from '@astrojs/node';

// Pages that are per-visitor (cart, checkout, email confirmation) are
// kept out of the sitemap and marked noindex.
const NOINDEX_PATHS = ['/cart/', '/checkout/', '/checkout/confirm/', '/checkout/complete/', '/download/'];

// Hybrid output: every page is still prerendered to static HTML (served
// by nginx from dist/client); only routes that opt out with
// `export const prerender = false` — the /api/* endpoints — run on the
// small Node server in dist/server/entry.mjs. See docs/commerce-plan.md.
export default defineConfig({
  site: 'https://nexttechnologygate.com',
  output: 'hybrid',
  adapter: node({ mode: 'standalone' }),
  build: {
    inlineStylesheets: 'auto',
  },
  compressHTML: true,

  // English is the default (routes at /); Turkish gets a /tr/ prefix.
  // Prefix-default-locale would put English at /en/ and read as a
  // heavier framework choice — we want /en/ and /tr/ mirroring for
  // the two languages only. TR is the primary market audience for
  // the NextLife product; EN is retained as the corporate language.
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'tr'],
    routing: {
      prefixDefaultLocale: false,
    },
  },

  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/^\/tr(?=\/)/, '');
        return !NOINDEX_PATHS.includes(path);
      },
      changefreq: 'monthly',
      priority: 0.7,
      // Tell search engines EN and TR versions are alternates of the
      // same content so they serve the right language per Accept-
      // Language / user geography.
      i18n: {
        defaultLocale: 'en',
        locales: {
          en: 'en-GB',
          tr: 'tr-TR',
        },
      },
    }),
  ],
});
