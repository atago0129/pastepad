/// <reference lib="webworker" />

// Vite injects this build's filenames and content hash into the standalone worker.
declare const build: { version: string; files: string[] }
const sw = self as unknown as ServiceWorkerGlobalScope
const scope = sw.registration.scope
const prefix = 'pastepad:shell:' + scope + ':'
const cacheName = prefix + build.version
const files = new Set(build.files.map(file => new URL(file, scope).href))

async function installShell() {
  const cache = await caches.open(cacheName)
  const requests = Array.from(files, url =>
    new Request(url, { cache: 'reload', credentials: 'omit', referrerPolicy: 'no-referrer' }))
  await cache.addAll(requests)
}

sw.addEventListener('install', event => {
  // Let the browser wait for open editors to close before switching versions.
  event.waitUntil(installShell())
})

async function activateShell() {
  const names = await caches.keys()
  await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
    .map(name => caches.delete(name)))
  await sw.clients.claim()
}

sw.addEventListener('activate', event => event.waitUntil(activateShell()))

sw.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = request.url === scope ? new URL('index.html', scope).href : request.url
  if (!files.has(url)) return
  event.respondWith(caches.match(url, { cacheName }).then(hit => hit ?? fetch(request)))
})
