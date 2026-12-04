// Service worker của app Đốc đơn: giúp Chrome Android nhận diện app để hiện nút "Cài đặt / Tạo biểu tượng".
// Không lưu đệm dữ liệu: luôn lấy trang mới nhất từ mạng, chỉ báo lỗi khi mất mạng.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Đốc đơn</title><body style="font-family:sans-serif;padding:40px 20px;text-align:center;color:#0b2f57"><h2>Chưa có kết nối mạng</h2><p>App Đốc đơn cần mạng để đọc dữ liệu. Hãy bật 4G hoặc Wi-Fi rồi thử lại.</p><button onclick="location.reload()" style="padding:12px 20px;border-radius:10px;border:0;background:#0e4b8f;color:#fff;font-size:16px">Thử lại</button></body>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
