import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

function offlineShell(): Plugin {
  let base = "/";
  return {
    name: "darflow-offline-shell",
    apply: "build",
    configResolved(config) {
      base = config.base;
    },
    generateBundle(_options, bundle) {
      const cachePrefix = base === "/" ? "darflow-" : `darflow:${base}:`;
      const cache = `${cachePrefix}${Date.now()}`;
      const assets = [...new Set([
        "index.html", "manifest.webmanifest", "darflow.svg",
        "icon-192.png", "icon-512.png", "media/inter.woff2",
        "media/market.jpg", "media/harira.jpg", "media/tajine.jpg", "media/lunchbox.jpg",
        ...Object.keys(bundle),
      ].map(filename => `${base}${filename}`))];
      this.emitFile({
        type: "asset", fileName: "sw.js", source: `
const cacheName = ${JSON.stringify(cache)};
const cachePrefix = ${JSON.stringify(cachePrefix)};
const base = ${JSON.stringify(base)};
const assets = ${JSON.stringify(assets)};

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(assets.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

const pushMessages = {
  bring: ['À ramener ce soir', 'Il reste des achats à ramener.', 'a-ramener'],
  reminder: ['Rappel du foyer', 'Un rappel est prévu maintenant.', 'rappels'],
  test: ['DarFlow', 'Les notifications fonctionnent sur ce téléphone.', 'parametres'],
};

self.addEventListener('push', event => {
  let payload;
  try { payload = event.data?.json(); } catch {}
  const kind = Object.hasOwn(pushMessages, payload?.kind) ? payload.kind : 'reminder';
  const [title, body, page] = pushMessages[kind];
  const route = base === '/' ? base + page : base + '#/' + page;
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: base + 'icon-192.png', data: { route },
    tag: typeof payload?.tag === 'string' ? 'darflow-' + payload.tag : undefined,
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.route || base, self.location.origin);
  if (target.origin !== self.location.origin || !target.pathname.startsWith(base)) return;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window' });
    const existing = windows.find(client => new URL(client.url).pathname.startsWith(base));
    if (existing) {
      if (existing.url !== target.href) {
        const navigated = await existing.navigate(target.href);
        if (navigated) return navigated.focus();
      } else {
        return existing.focus();
      }
    }
    await self.clients.openWindow(target.href);
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(base)) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(base + 'index.html')) || fetch(request);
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
