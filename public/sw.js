/* AMIA OS — service worker tối giản và an toàn:
 * - Tài nguyên tĩnh bất biến (/_next/static, biểu tượng, phông): lấy từ bộ nhớ đệm trước, có thì khỏi tải lại.
 * - Trang (điều hướng): luôn hỏi mạng trước (dữ liệu y tế/tiền không bao giờ phục vụ bản cũ); mất mạng mới hiện trang dự phòng.
 *   Bật navigationPreload: trình duyệt gửi yêu cầu trang NGAY, song song với lúc khởi động service worker (trước đây phải chờ worker
 *   dậy rồi mới fetch → chậm thêm ~0,2–1 s mỗi lần mở trang).
 * - API, hành động máy chủ, mọi yêu cầu không phải GET: không đụng tới. */
const BO_NHO = "amia-os-v4";
const DU_PHONG = "/offline.html";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(BO_NHO).then((c) => c.addAll([DU_PHONG, "/icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(Promise.all([
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== BO_NHO).map((k) => caches.delete(k)))),
    self.registration.navigationPreload ? self.registration.navigationPreload.enable().catch(() => {}) : null,
  ]).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  if (r.mode === "navigate") {
    e.respondWith((async () => {
      // Mạng chớp hoặc máy chủ đang khởi động lại lúc cập nhật bản mới (vài giây): thử lại 2 lần trước khi hiện trang "Mất kết nối".
      for (let i = 0; i < 3; i++) {
        try { return (i === 0 && (await e.preloadResponse)) || (await fetch(r)); }
        catch { if (i < 2) await new Promise((x) => setTimeout(x, 1500)); }
      }
      return (await caches.match(DU_PHONG)) || Response.error();
    })());
    return;
  }
  if (u.pathname.startsWith("/_next/static/") || /\.(?:png|jpg|svg|ico|woff2?)$/.test(u.pathname)) {
    e.respondWith(caches.open(BO_NHO).then(async (c) => {
      const co = await c.match(r);
      if (co) return co;
      const moi = await fetch(r);
      if (moi.ok) c.put(r, moi.clone());
      return moi;
    }));
  }
});

/* Thông báo đẩy: máy chủ gửi {tieuDe, noiDung, url, tag, imLang}. Hiện lên màn hình kể cả khi đã đóng tab AMIA (trình duyệt còn chạy / app đã cài).
 * Có tiếng/rung theo cài đặt hệ điều hành (silent:false); imLang = người nhận đã bấm "Tắt tiếng" ở chuông: hiện nhưng không kêu, không rung.
 * Cùng tag (cùng một việc/phiếu) thì thay thông báo cũ và báo lại. Đang mở AMIA thì nhắn cho trang để trang kêu "ting" như chuông trong app.
 * Chạm vào: có tab AMIA đang mở thì đưa tab đó lên và chuyển tới đúng trang; chưa có thì mở cửa sổ mới. */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { noiDung: e.data ? e.data.text() : "" }; }
  const im = !!d.imLang;
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.tieuDe || "AMIA OS", {
      body: d.noiDung || "", icon: "/icon-192.png", badge: "/icon-192.png", lang: "vi", timestamp: Date.now(),
      tag: d.tag || undefined, renotify: !!d.tag && !im, silent: im, ...(im ? {} : { vibrate: [120, 60, 120] }),
      data: { url: d.url || "/trang-chu" },
    }),
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then((ds) => ds.forEach((c) => c.postMessage({ loai: "amia-push", imLang: im, tag: d.tag || null }))).catch(() => {}),
  ]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/trang-chu", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (ds) => {
    const cua = ds.filter((c) => c.url.startsWith(self.location.origin));
    const dung = cua.find((c) => c.url === url);
    if (dung) return dung.focus();
    const co = cua.find((c) => c.focused) || cua[0];
    if (co) {
      const c = await co.focus();
      return "navigate" in c ? c.navigate(url).catch(() => self.clients.openWindow(url)) : c;
    }
    return self.clients.openWindow(url);
  }));
});
