const SHELL_CACHE = 'shell-v2';
const API_CACHE = 'api-v2';


const APP_SHELL = [
    '/',
    '/index.html',
    '/manifest.webmanifest'

];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE).then((cache) => cache.addAll(APP_SHELL))
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});


self.addEventListener('fetch', (event) => {
    const req = event.request;
    const url = new URL(req.url);


    if (req.mode === 'navigate') {
        event.respondWith(navigationHandler(req));
        return;
    }


    if (url.pathname.startsWith('/api/')) {
        event.respondWith(networkFirst(req));
        return;
    }


    event.respondWith(cacheFirst(req));
});

async function navigationHandler(_req) {
    try {

        const fresh = await fetch('/index.html', { cache: 'no-store' });

        const cache = await caches.open(SHELL_CACHE);
        cache.put('/index.html', fresh.clone());
        return fresh;
    } catch {

        const cached = await caches.match('/index.html');
        return cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
}

async function cacheFirst(req) {
    const cached = await caches.match(req);
    if (cached) return cached;

    try {
        const fresh = await fetch(req);

        if (req.method === 'GET') {
            const cache = await caches.open(SHELL_CACHE);
            cache.put(req, fresh.clone());
        }
        return fresh;
    } catch {

        return new Response('', { status: 504 });
    }
}

async function networkFirst(req) {
    const cache = await caches.open(API_CACHE);
    try {
        const fresh = await fetch(req);


        if (req.method === 'GET') {
            cache.put(req, fresh.clone());
        }

        return fresh;
    } catch {
        if (req.method === 'GET') {
            const cached = await cache.match(req);
            if (cached) return cached;
        }
        return new Response(JSON.stringify({ offline: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    }
}

function openDB() {
    return new Promise((resolve, reject) => {
        const r = indexedDB.open('fridgescan-db', 1);
        r.onupgradeneeded = () => {
            const db = r.result;
            if (!db.objectStoreNames.contains('outbox')) {
                db.createObjectStore('outbox', { keyPath: 'id' });
            }
        };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
    });
}

async function outboxGetAll() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('outbox', 'readonly');
        const store = tx.objectStore('outbox');
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
    });
}

async function outboxClear(ids) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction('outbox', 'readwrite');
        const store = tx.objectStore('outbox');
        for (const id of ids) store.delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-outbox') {
        event.waitUntil(syncOutbox());
    }
});

async function syncOutbox() {
    const pending = await outboxGetAll();
    if (!pending.length) return;

    try {
        const res = await fetch('/api/sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: pending })
        });

        if (res.ok) {
            await outboxClear(pending.map(p => p.id));
            const clients = await self.clients.matchAll({ type: 'window' });
            for (const c of clients) c.postMessage({ type: 'SYNC_DONE' });
        }
    } catch {

    }
}


self.addEventListener('push', (event) => {
    let data = {};
    try { data = event.data.json(); } catch { }

    const title = data.title || 'FridgeScan';
    const options = {
        body: data.body || 'Imate novu obavijest.',
        icon: '/icons/icon-192.png'
    };

    event.waitUntil(self.registration.showNotification(title, options));
});
