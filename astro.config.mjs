import { defineConfig } from 'astro/config';
import AstroPWA from '@vite-pwa/astro';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://corvidae.tools',
  output: 'static',
  build: { format: 'file' },
  integrations: [
    // build.format is 'file', so pages are written as tools/rook.html, but Cloudflare serves them at /tools/rook.
    // List the URLs people (and Google) actually use, not the .html ones that redirect.
    sitemap({
      serialize(item) {
        item.url = item.url.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
        return item;
      }
    }),
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: 'script',
      manifest: {
        name: 'corvidae.tools',
        short_name: 'corvidae',
        description: 'A small flock of browser-based tools. Nothing you drop in here gets uploaded anywhere.',
        start_url: '/',
        display: 'standalone',
        background_color: '#0d0d0f',
        theme_color: '#0d0d0f',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        // Activate a new service worker as soon as it installs, instead of waiting for every tab to close.
        skipWaiting: true,
        clientsClaim: true,
        // Pages, scripts and icons are cached up front, so every tool opens offline.
        // The large bird art is cached the first time each page is viewed instead.
        globPatterns: ['**/*.{html,js,css,svg,ico,webmanifest}', 'favicon-*.png', 'icon-*.png', 'apple-touch-icon.png'],
        // The HEIC decoder (about 1.5 MB), PNG optimizer and OCR engine (about 7 MB) are only downloaded when needed, then cached below.
        globIgnores: ['vendor/**'],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.endsWith('-mark.webp'),
            handler: 'CacheFirst',
            options: { cacheName: 'bird-art', expiration: { maxEntries: 30 } }
          },
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/vendor/libheif/'),
            handler: 'CacheFirst',
            options: { cacheName: 'heic-decoder', expiration: { maxEntries: 6 } }
          },
          {
            // OCR engine (about 7 MB, from /vendor/tesseract/): downloaded when someone first reads an image, then kept for offline use
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/vendor/tesseract/'),
            handler: 'CacheFirst',
            options: { cacheName: 'ocr-engine', expiration: { maxEntries: 8 } }
          },
          {
            // PDF page previews for Nutcracker (about 2 MB, from /vendor/pdfjs/): downloaded when someone first adds a PDF, then kept for offline use
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/vendor/pdfjs/'),
            handler: 'CacheFirst',
            options: { cacheName: 'pdf-previews', expiration: { maxEntries: 30 } }
          },
          {
            // PNG optimizer worker (about 65 KB): fetched when a PNG is optimized, then kept for offline use
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/vendor/png/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'png-worker', expiration: { maxEntries: 4 } }
          },
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
});
