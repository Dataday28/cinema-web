/*
 * Service worker mínimo de la PWA (V11.2).
 *
 * Solo guarda la "cáscara" de la app (index.html, JS/CSS con hash, iconos y
 * manifiesto) para que abra rápido y sin conexión muestre la app (con su
 * aviso de conexión). Nunca toca peticiones a Jellyfin ni a otros orígenes,
 * ni nada que no sea GET: datos, imágenes, vídeo y tokens van siempre a la red.
 */

const CACHE = 'jellyfin-web-shell-v1';
const MAX_ASSETS = 80;
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((cache) => cache.addAll(SHELL))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
            )
            .then(() => self.clients.claim())
    );
});

/** Borra las entradas más antiguas (JS/CSS de versiones anteriores). */
async function trimCache(cache) {
    const keys = await cache.keys();
    const excess = keys.length - MAX_ASSETS;

    for (let index = 0; index < excess; index += 1) {
        const key = keys[index];

        if (key && !SHELL.includes(new URL(key.url).pathname)) {
            await cache.delete(key);
        }
    }
}

/** Páginas: primero la red (siempre la última versión); sin red, la copia. */
async function handleNavigation(request) {
    const cache = await caches.open(CACHE);

    try {
        const response = await fetch(request);

        if (response.ok) {
            await cache.put('/', response.clone());
        }

        return response;
    } catch {
        const cached = await cache.match('/');

        return cached ?? Response.error();
    }
}

/** /assets/* lleva hash en el nombre: no cambia nunca → primero la caché. */
async function handleAsset(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);

    if (cached) return cached;

    const response = await fetch(request);

    if (response.ok) {
        await cache.put(request, response.clone());
        await trimCache(cache);
    }

    return response;
}

/** Iconos y manifiesto: la copia al momento y se actualiza en segundo plano. */
async function handleStatic(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    const network = fetch(request)
        .then(async (response) => {
            if (response.ok) await cache.put(request, response.clone());
            return response;
        })
        .catch(() => cached ?? Response.error());

    return cached ?? network;
}

self.addEventListener('fetch', (event) => {
    const { request } = event;

    if (request.method !== 'GET') return;
    if (request.headers.has('Authorization')) return;

    const url = new URL(request.url);

    // Solo el propio origen (Jellyfin suele estar en otro: no se toca).
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith(handleNavigation(request));
        return;
    }

    if (url.pathname.startsWith('/assets/')) {
        event.respondWith(handleAsset(request));
        return;
    }

    if (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest') {
        event.respondWith(handleStatic(request));
    }

    // Todo lo demás (incluido Jellyfin si se sirve desde el mismo origen): red.
});
