import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Static output — deploys as plain HTML/CSS/JS to any static host
// (Hetzner nginx vhost, per the corporate-website plan).
export default defineConfig({
  site: 'https://nexttechnologygate.com',
  output: 'static',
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
