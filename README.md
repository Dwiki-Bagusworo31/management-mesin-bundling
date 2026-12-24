# Management Mesin Bundling — PT Orson Indonesia

Aplikasi pendataan dan monitoring bersama untuk 15 mesin bundling.

## Modul aplikasi
- Dashboard ringkasan status dan operasional 15 mesin.
- Master mesin dan spesifikasi.
- Critical parts per mesin.
- Status mesin dan riwayat perbaikan/improvement beserta foto.
- Formasi manpower Shift 1, 2, dan 3.
- Catatan output, target teoritis BOX, produk, dan snapshot manpower per shift.
- Riwayat produksi terstruktur per mesin/tanggal/shift dengan filter mesin, periode, shift, produk, dan operator.
- Ekspor CSV dan cetak/PDF dari hasil filter.
- Edit catatan historis dengan timestamp serta audit perubahan nilai lama dan baru.
- Backup dan pemulihan data JSON.

## Penyimpanan dan autentikasi
- Master mesin tetap disimpan pada `public.machine_records`.
- Riwayat produksi terstruktur disimpan pada `public.production_records` dan disinkronkan otomatis dari catatan shift melalui trigger database.
- Perubahan catatan historis direkam pada `public.production_record_audit`.
- Konfigurasi output BOX tetap disimpan pada `public.box_configurations`.
- Login menggunakan Supabase Auth email/password. Pendaftaran publik tidak dibuka.
- Browser menyimpan cache lokal, tetapi data pusat Supabase menjadi sumber data saat sesi berhasil dimuat.
- Integrasi cloud memuat 15 mesin. Perubahan hanya dikirim untuk mesin yang berubah.
- Update menggunakan pemeriksaan `updated_at` (optimistic concurrency). Jika mesin yang sama berubah dari perangkat lain, penyimpanan ditolak sebagai konflik; data lokal tidak otomatis menimpa versi cloud.
- Foto disimpan sebagai data URL pada record JSON. Perlu pemantauan ukuran record/database; migrasi ke Supabase Storage direkomendasikan bila ukuran foto bertambah.
- RLS/grants saat ini mengizinkan pengguna terautentikasi membaca dan mengubah data bersama. Penghapusan langsung diblokir. Ini adalah model akses tim bersama, bukan pembatasan per-peran.

## Branch dan deployment
- `main` adalah versi produksi saat ini dan tidak boleh diganti sebelum pengujian staging lulus.
- Implementasi riwayat produksi saat ini berada pada branch `preview/wallpaper-orson` dan `wrangler.jsonc` memakai nama Worker preview.
- Branch preview memuat `cloud-sync.js`, Supabase JS client, dan workflow validasi JavaScript.
- File `index.html` memuat library Supabase dan `cloud-sync.js` pada halaman aplikasi utama.
- Cloudflare Worker menggunakan static assets dari root repository. Build command tidak diperlukan; deploy command pada konfigurasi Worker menggunakan Wrangler.
- Jangan merge ke `main` sebelum Preview Cloudflare benar-benar mengambil branch staging dan tes lintas perangkat berhasil.

## Checklist sebelum produksi
1. Verifikasi deployment Preview berasal dari `preview/wallpaper-orson`.
2. Uji login akun operasional.
3. Pastikan 15 mesin, 7 catatan historis awal, dan 47 konfigurasi BOX tampil.
4. Uji filter riwayat, edit catatan, audit log, ekspor CSV, dan cetak/PDF.
5. Uji edit satu mesin, reload, logout/login, dan perangkat kedua.
6. Uji konflik saat dua perangkat mengedit mesin yang sama; pastikan konflik ditolak dan tidak menimpa data.
7. Uji penyimpanan foto serta kapasitas data.
8. Setelah semua tes lulus, buat pull request ke `main`, review perubahan, lalu merge dan verifikasi deployment produksi.
