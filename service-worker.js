// WAJIB sama dengan nomor versi di Kelasku.html (PRA_MODE.versi)
const VERSI_APLIKASI = '1.6';
const NAMA_CACHE = 'pra-erapor-' + VERSI_APLIKASI;

const FILE_LOKAL = [
  './Kelasku.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

const FILE_CDN = [
  'https://cdn.tailwindcss.com/',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
  'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
];

// Simpan file inti & 4 library CDN saat Service Worker dipasang
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(NAMA_CACHE).then(async (cache) => {
      await cache.addAll(FILE_LOKAL);

      // Simpan library CDN satu per satu agar jika salah satu gagal, pemasangan tidak batal
      await Promise.all(
        FILE_CDN.map(async (url) => {
          try {
            const res = await fetch(url);
            if (res && (res.ok || res.type === 'opaque')) {
              await cache.put(url, res);
            }
          } catch (err) {
            try {
              const resNoCors = await fetch(url, { mode: 'no-cors' });
              if (resNoCors && resNoCors.type === 'opaque') {
                await cache.put(url, resNoCors);
              }
            } catch (_) {
              // Dilewati dulu, nanti otomatis tersimpan saat dimuat online
            }
          }
        })
      );
    })
  );
  self.skipWaiting();
});

// Hapus cache versi lama jika nanti ada pembaruan
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((daftarCache) =>
      Promise.all(
        daftarCache
          .filter((nama) => nama !== NAMA_CACHE)
          .map((nama) => caches.delete(nama))
      )
    )
  );
  self.clients.claim();
});

// Atur pengambilan file agar cepat dan tetap berjalan saat offline
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Abaikan selain GET dan abaikan link blob:/data:/ekstensi browser
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;

  // Pemeriksaan versi dan unduhan versi baru langsung ke internet, tidak lewat salinan lama
  if (req.cache === 'no-store') return;
  if (req.cache === 'reload' && req.mode !== 'navigate') return;

  // Halaman utama: utamakan internet (agar update terbaru masuk), fallback ke cache saat offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const salinan = res.clone();
            caches.open(NAMA_CACHE).then((cache) => cache.put(req, salinan));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || caches.match('./Kelasku.html'))
        )
    );
    return;
  }

  // Ikon, manifest, dan library CDN: utamakan cache agar cepat & tetap aktif offline
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const salinan = res.clone();
          caches.open(NAMA_CACHE).then((cache) => cache.put(req, salinan));
        }
        return res;
      });
    })
  );
});