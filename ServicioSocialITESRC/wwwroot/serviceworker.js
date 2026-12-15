const CACHE_PREFIX = "servicio-social-itesrc-";
const CACHE_VERSION = "v272";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${CACHE_VERSION}`;
const PAGE_CACHE = `${CACHE_PREFIX}pages-${CACHE_VERSION}`;
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const PDF_RENDERER_ROOT = "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.4.624/";

// Recursos de interfaz para iniciar la PWA sin conexión. La API siempre queda Network Only.
const APP_SHELL = [
    "/",
    "/manifest.json",
    "/html/Login.html",
    "/html/Waiting.html",
    "/css/index.css?v=198",
    "/imgs/logo-itesrc.png",
    "/scripts/pwa.js?v=9",
    "/scripts/login.js?v=2",
    "/scripts/alumno.js?v=115",
    "/scripts/admin.js?v=122",
    "/scripts/firma.js?v=19",
    "/scripts/notificaciones.js?v=1",
    "/imgs/logo_tec.png",
    "/imgs/Logo-TecNM_blanco.png",
    "/icon512_maskable.png",
    "/icon512_rounded.png",
    "/fonts/Montserrat-Bold.ttf",
    "/fonts/Montserrat-SemiBold.ttf",
    "/fonts/Montserrat-Variable.ttf"
];

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(SHELL_CACHE);
        await cache.addAll(APP_SHELL);
        await self.skipWaiting();
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const names = await caches.keys();
        await Promise.all(names
            .filter(name => name.startsWith(CACHE_PREFIX)
                && ![SHELL_CACHE, PAGE_CACHE, STATIC_CACHE].includes(name))
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

async function cacheFirst(request) {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(request)
        || await caches.match(request, { cacheName: SHELL_CACHE });
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok && (response.type === "basic" || (request.url.startsWith(PDF_RENDERER_ROOT) && response.type === "cors"))) {
        await cache.put(request, response.clone());
    }
    return response;
}

async function networkFirstPage(request) {
    const pageCache = await caches.open(PAGE_CACHE);
    try {
        const response = await fetch(request);
        if (response.ok && response.type === "basic" && !response.redirected) {
            await pageCache.put(request, response.clone());
        }
        return response;
    } catch {
        const cached = await pageCache.match(request)
            || await caches.match(request, { cacheName: SHELL_CACHE });
        if (cached) return cached;
        return Response.error();
    }
}

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method === "GET" && url.href.startsWith(PDF_RENDERER_ROOT)) {
        event.respondWith(cacheFirst(request));
        return;
    }
    if (url.origin !== self.location.origin) return;
    if (request.method !== "GET" || url.pathname.startsWith("/api/")) return;

    if (request.mode === "navigate") {
        if (url.pathname === "/" || url.pathname.startsWith("/html/")) {
            event.respondWith(networkFirstPage(request));
        }
        return;
    }

    if (["script", "style", "font", "image"].includes(request.destination)) {
        event.respondWith(cacheFirst(request));
    }
});

self.addEventListener("push", event => {
    const raw = event.data?.text() ?? "";
    let data = {};
    try {
        data = raw ? JSON.parse(raw) : {};
    } catch {
        data = { body: raw || "Tienes una nueva notificación." };
    }

    event.waitUntil(self.registration.showNotification(data.title || "Servicio Social ITESRC", {
        body: data.body || "Tienes una actualización de tu trámite.",
        icon: "/icon512_rounded.png",
        badge: "/icon512_maskable.png",
        data: { url: data.url || "/html/Alumno.html" }
    }));
});

self.addEventListener("notificationclick", event => {
    event.notification.close();
    const destination = new URL(event.notification.data?.url || "/html/Alumno.html", self.location.origin);
    if (destination.origin !== self.location.origin) return;

    event.waitUntil((async () => {
        const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of clients) {
            if (!("focus" in client)) continue;
            if ("navigate" in client && client.url !== destination.href) {
                await client.navigate(destination.href);
            }
            return client.focus();
        }
        return self.clients.openWindow(destination.href);
    })());
});
