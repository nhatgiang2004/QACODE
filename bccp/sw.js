// Service worker của app Đốc đơn (bản 2026.12.24-1)
// - Giúp Chrome Android nhận diện app để hiện nút "Cài đặt / Tạo biểu tượng".
// - Không lưu đệm dữ liệu: luôn lấy trang mới nhất từ mạng, chỉ báo lỗi khi mất mạng.
// - Nhận thông báo đẩy (Firebase Cloud Messaging) và hiện lên điện thoại; bấm vào thông báo mở đúng đơn.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Đốc đơn</title><body style="font-family:sans-serif;padding:40px 20px;text-align:center;color:#0b2f57"><h2>Chưa có kết nối mạng</h2><p>App Đốc đơn cần mạng để đọc dữ liệu. Hãy bật 4G hoặc Wi-Fi rồi thử lại.</p><button onclick="location.reload()" style="padding:12px 20px;border-radius:10px;border:0;background:#0e4b8f;color:#fff;font-size:16px">Thử lại</button></body>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data ? e.data.json() : {}; } catch (x) { p = { data: { body: e.data ? e.data.text() : '' } }; }
  const d = p.data || p, n = p.notification || {};
  const title = d.title || n.title || 'Đốc đơn';
  const opt = { body: d.body || n.body || '', icon: './icon/bccp-192.png', badge: './icon/bccp-192.png', lang: 'vi', data: { url: d.url || './index.html?src=push' } };
  if (d.tag) { opt.tag = d.tag; opt.renotify = true; }
  e.waitUntil(self.registration.showNotification(title, opt));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './index.html', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) { c.postMessage({ dd: 'push', url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
