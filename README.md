# Management Mesin Bundling — PT Orson Indonesia

Web app untuk pendataan dan monitoring 10 mesin di area Bundling.

## Modul versi awal
- Dashboard ringkasan 10 mesin dan status operasional.
- Master mesin: identitas dan spesifikasi.
- Critical part per mesin dan rekap seluruh mesin.
- Status Ready / On Maintenance dan catatan maintenance.
- Formasi manpower Shift 1, Shift 2, dan Shift 3.
- Penyimpanan prototipe menggunakan browser localStorage.

## Menjalankan
Buka `index.html` di browser atau deploy repository sebagai static site.

## Catatan data
Versi ini menyimpan data di browser perangkat yang digunakan. Data belum tersinkron antar pengguna/perangkat dan belum menggunakan autentikasi atau database server. Integrasi database dan kontrol akses harus ditambahkan sebelum digunakan sebagai sistem operasional bersama.


## Cloud sync preview (branch `feature/supabase-cloud-sync`)

This branch adds a preview integration with the Supabase project for shared machine data:
- Supabase JS client is pinned to version 2.120.1 and uses the project's publishable key only.
- Sign-in uses Supabase Auth email/password. Public self-registration is intentionally not exposed.
- The app loads and saves the 10 machine records in `public.machine_records`.
- The existing browser cache is retained. If the cloud database is empty but this browser has operational records, the app asks before importing local records; declining triggers a downloadable backup before the empty cloud data is loaded.
- The production branch `main` and its GitHub Pages deployment are not changed by this preview branch.

### Required before using this branch

1. An administrator must create at least one Supabase Auth user. The project currently has zero Auth users, so login cannot yet be tested.
2. Test login, cloud loading, saving, and restoring from a browser backup before merging.
3. The current table stores a complete machine object per row. Simultaneous edits by multiple users to the same machine can overwrite one another; a normalized activity/history schema and conflict handling are still needed before wider operational rollout.
4. Supabase migration `tighten_machine_records_privileges` has been applied. Database grants were tightened: anonymous access is revoked, and authenticated users can read, insert, and update machine rows; direct row deletion is blocked. The remaining RLS policies still allow every authenticated user to access all 10 machine rows. This is a shared-team model, not role-based authorization. Add role-based controls before production if operators, supervisors, and administrators need different permissions.
5. Configure Cloudflare Pages to deploy this static site from the repository root. No build command is required; use the root directory as the output directory. Keep GitHub Pages unchanged until the Cloudflare deployment is verified.

This is a staging implementation, not a production release.
