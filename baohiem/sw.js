/* Service worker tối thiểu: cho phép cài app lên màn hình chính, lưu sẵn màn chờ để mở nhanh.
   Dữ liệu app (Google Apps Script) luôn lấy trực tiếp từ mạng, không lưu. */
const CACHE = "baohiem-shell-v2";
const SHELL = ["./", "./index.html", "./manifest.json", "../icon/baohiem-180.png?v=1", "../icon/baohiem-192.png?v=1", "../icon/baohiem-512.png?v=1"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;      /* chỉ trang mở app, không đụng Apps Script */
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match("./"))));
});
