import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

function offlineShell(): Plugin {
  return {
    name: "darflow-offline-shell",
    apply: "build",
    generateBundle(_options, bundle) {
      const cache = `darflow-${Date.now()}`;
      const assets = [...new Set([
        "/index.html", "/manifest.webmanifest", "/darflow.svg",
        "/icon-192.png", "/icon-512.png", "/media/inter.woff2",
        "/media/market.jpg", "/media/harira.jpg", "/media/tajine.jpg", "/media/lunchbox.jpg",
        ...Object.keys(bundle).map(filename => `/${filename}`),
      ])];
      this.emitFile({
        type: "asset", fileName: "sw.js", source: `
const cacheName = ${JSON.stringify(cache)};
const assets = ${JSON.stringify(assets)};

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('darflow-') && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match('/index.html')) || fetch(request);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // The prebuilt assets are identical for every request origin header.
    return (await cache.match(request, { ignoreVary: true })) || fetch(request);
  })());
});
`,
      });
    },
  };
}

export default defineConfig({ plugins: [tailwindcss(), offlineShell()] });
