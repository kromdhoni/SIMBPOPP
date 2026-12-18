# SDD ledger — plan: inline (5 fitur laporan BPOPP + animasi, SIMBOPP YPM)

Repo: `D:\M A S T E R\. AI\SIMBPOPP YPM` (bukan git repo → ledger file menggantikan commit)

## Task 1: Root-cause build failure  ✅
- Evidence: `npx tsc -b --pretty false` → `src/App.tsx(179,1843) TS1005 ';' expected` + `src/App.tsx(182,766) TS1381 Unexpected token`
- Root cause A (179): `.map(b=>{ ... return <tr>…</tr>)}` — closing order reversed. Block-body arrow needs `})`, file had `)}`.
- Root cause B (182): stray `}` after the "PDF" `</button>` in Pencairan actions div — the ghost button was never wrapped in `{canEdit&&…}`.
- Root cause C (logic): `bkuRows` declared at module scope but reads `data`/`posted`/`dateFrom`/`dateTo` which live inside `App()`.
- Root cause D (logic): `rupiahInput` = `Math.max(0,Math.round(Number(v)||0))` — `Number("Rp 8.450.000")` is NaN → 0. Edit modals fed `idr(amount)` into the field → editing would zero the amount / trip validation.
- Root cause E (UX): money inputs `type="number"` were seeded with `idr()` strings ("Rp 8.450.000") → invalid for number inputs.
- Root cause F (API): `jspdf-autotable` v5 exports `autoTable(doc, opts)`; the file used the v3 side-effect `doc.autoTable()` form.
- Root cause G: `startEdit()` changed the edit target but never called `setShow(true)` → tombol Edit tidak membuka modal.
- Root cause H: `saveEdit()` validated `form.description`/`form.amount` while the modal menampilkan nilai dari `editItem` → menyimpan tanpa mengubah field selalu gagal. Fixed with `pick()` fallback.
- Root cause I: `cancelEdit()` did not close the modal after a successful save.
- Root cause J: `xlsx` v0.18.5 ESM has no default export → `import * as XLSX`.

## Task 2: Rewrite App.tsx ke JSX multi-baris + 5 fitur ✅
- `src/App.tsx` ditulis ulang dari nol dengan komponen terpisah (`RampMeter`, `PeriodFilter`, `DocPicker`, `FocusRail`, `TxTable`, `CashFlowChart`).
- Fitur: (1) realisasi per komponen + status terlapor di RKAS/Laporan, (2) export PDF/XLSX/CSV via `jspdf-autotable` v5 + lazy import, (3) filter periode tanggal di Transaksi/BKU/Pencairan/Laporan, (4) lampiran dokumen per transaksi (DocPicker + unlink/link dua arah), (5) pencairan terikat komponen RKAS.
- `src/types.ts`: `BudgetItem.reported`, `Transaction.documentIds`/`reported`, `Disbursement.budgetId`/`component`.
- `src/lib/format.ts`: `rupiahInput` kini parsing angka berformat.
- `vite.config.ts`: manualChunks + lazy loading → initial bundle 325 kB → 179 kB gzip.

## Task 3: Verifikasi browser ✅
- `npx tsc -b --pretty false` → exit 0.
- `npm run build` → success, chunk warning non-blocking.
- 10 halaman + login: 0 console error, semua nav bekerja.
- Grafik: 9 bar, Y-axis 0–180jt.
- Edit transaksi: modal terbuka, nominal plain `8450000`, save → 9500000, docId linked, modal tertutup, 0 error.
- Export: 8 file terunduh (transaksi/bku/pencairan/realisasi-rkas, PDF + XLSX), 0 error.
- Filter tanggal: 13 baris → 6 (1–30 Nov) → 13 setelah Reset.
- Toggle terlapor: badge 12 → 11.
- Hapus item RKAS: 4 → 3, audit `DELETE` tercatat, konfirmasi muncul.
- Status pencairan "Berubah" berkedip + tombol tandai dibaca.

## Task 4: Deploy + laporan akhir ✅
- `firebase deploy --only hosting` → 16 file, release complete.
- Live https://simbpopp-ypm.web.app: login, 10 halaman, 0 console error.
- Live PDF export → `realisasi-rkas-2026.pdf` terunduh; chunk jspdf/autotable dimuat dari hosting, 0 error.
- `DESIGN.md` ditulis sebagai catatan design system + 4 raise + 5 fitur.

## Task 5: Logo terbaru + warna burgundy ✅
- Sumber: `C:\Users\kromd\Downloads\Logo Aplikasi Pendidikan SIMBPOPP YPM.png` (1254×1254) —
  cocok dengan gambar yang dikirim user.
- `public/logo.png` (512px) + `public/icon-192.png` (192px) digenerate via ffmpeg lanczos.
- Warna latar logo disample: gradien `#B71341` (terang) → `#450106` (gelap);
  dipilih **burgundy `#6E1122`** sebagai aksen utama (contrast ~11.9:1 dengan putih).
- Token `--marun*` → `--burgundy*`: `#6E1122` / deep `#480713` / soft `#8A2436` / tint `#F5E7E9`.
- Hardcoded warna disinkron: ring, bayangan kartu Saldo, hover tabel, ramp 11 tingkat,
  header PDF (`BURGUNDY_RGB = [110,17,34]`).
- `index.html` + `manifest.webmanifest` theme-color → `#6E1122`.
- `PRODUCT.md` + `DESIGN.md` diperbarui untuk brand commitments baru.
- Detector impeccable: 1 warning side-tab 6px pada `.login-card::before` → dihapus,
  diganti hairline `border-top: 1px solid var(--burgundy-soft)`. Re-run → `[]`.
- Build sukses, deploy 16 file, live: `--burgundy #6E1122`, theme `#6E1122`, rail
  `rgb(110,17,34)`, logo 512px termuat, 0 console error.
- Catatan: browser sempat menyajikan `index.html` cache lama; `reload(ignoreCache)` memuat versi baru.

## Task 6: Pengaturan lengkap + tombol Simpan ✅
- `src/lib/settings.ts` baru: `AppSettings`, `loadSettings`/`saveSettings`, key `simbopp-ypm-settings-v1`
  (terpisah dari data agar Reset data tidak menghapus identitas).
- Halaman Pengaturan jadi draft-based: perubahan hanya masuk state `draft`, tombol
  **Simpan Pengaturan** yang commit ke localStorage + Audit Trail (saldo awal).
  Ada indikator "belum disimpan", **Batalkan perubahan**, dan toast konfirmasi.
- Fitur baru: identitas aplikasi/sekolah/judul laporan, pejabat untuk tanda tangan PDF,
  role persisten, toggle Kurangi animasi (`.reduce-motion`), backup JSON, restore JSON
  (validasi struktur + confirm), ringkasan data, waktu tersimpan terakhir.
- `exportPdf` kini menerima `meta`: nama app/sekolah di header + baris tanda tangan di footer.
- Verifikasi browser: simpan tersimpan + sidebar berubah + reduce-motion aktif; dirty→discard
  bekerja; backup `cadangan-simbopp-2026-12-11.json` 13.303 byte terunduh; restore file uji
  mengubah school/year/role/opening/budget/tx sesuai isi file; PDF `realisasi-rkas-2027.pdf`
  7.619 byte terunduh; 10 halaman 0 console error.
- Detector impeccable `[]`, build sukses, deploy 16 file, live bundle `index-D3f2_ETE.js`,
  0 error, tombol & field Pengaturan hadir.

## Task 7: Adaptasi Android (mobile web) ✅
- Kendala awal: viewport browser 800px → dibuat harness iframe 390/360px untuk benar-benar
  melihat media query phone (file harness dihapus setelah verifikasi).
- Temuan dari render 390px: header melipat 2 baris, logout turun baris sendiri, tidak ada
  nav bawah, tombol "Tambah" sulit dijangkau, form modal tersentuh di tengah layar.
- Implementasi: `.bottom-nav` 6 item (Dashboard/Transaksi/BKU/Laporan/Pengaturan/Lainnya)
  → Lainnya membuka drawer 10 menu; hamburger & logout disembunyikan di phone, logout
  dipindah ke drawer; header satu baris; `.mobile-fab` 56px di 5 halaman data; tombol
  Tambah di panel-head disembunyikan; form `.modal` jadi bottom sheet (90dvh, handle,
  safe-area); input 16px; fokus transaksi default aktif ≤760px; `th/td:first-child`
  sticky; target sentuh 48px `@media (pointer: coarse)`; `viewport-fit=cover` +
  `env(safe-area-inset-*)`.
- Verifikasi 390px & 360px: 10 halaman 0 console error, tanpa overflow horizontal,
  label nav tidak terpotong (63px/item), header 65px, FAB (318,710)/56px, drawer
  `left:0`, sheet `y:84 radius:20px`, input 16px, kolom pertama tabel melekat.
- Batas bukti: Chromium desktop + iframe, bukan perangkat Android fisik — gesture nyata,
  performa perangkat, dan Safari belum diuji.
- Detector `[]`, build sukses, deploy 16 file, live bundle `index-D5FCFsbp.js`, 0 error.

## Task 8: Perbaikan interaksi drawer & bottom bar (feedback user) ✅
- Keluhan: (1) klik "Lainnya" saat drawer terbuka tidak menutup (harus pilih menu),
  (2) tombol logout di drawer tidak tampil teksnya, (3) Pengaturan terlalu sering
  dipakai untuk masuk bottom bar.
- Perbaikan: `Lainnya` jadi toggle (`setMobile(m => !m)`, `aria-expanded`), tambah
  `.drawer-scrim` (klik area gelap menutup), tombol ✕ `.drawer-close` di brand drawer,
  handler Escape, `body.drawer-open` mengunci scroll, FAB disembunyikan saat drawer
  terbuka, ganti menu di drawer kini `scrollTo top` smooth; bottom bar jadi 4 menu
  (Dashboard/Transaksi/BKU/Laporan) + Lainnya, Pengaturan hanya di drawer; CSS
  `.logout-mobile` diberi warna teks `#F6EDE3`, latar kontras, lebar penuh, tinggi
  46px agar teks terbaca jelas.
- Verifikasi iframe 390/360px (dev server): toggle buka→tutup via Lainnya (x:0 →
  -274), tutup via scrim & via ✕, `logoutText = "Keluar dari aplikasi"` dengan warna
  `rgb(246,237,227)`, 5 item nav bawah (69px/item @360px, tidak terpotong), tanpa
  overflow horizontal, 0 console error. Build sukses → deploy; live bundle
  `index-5-UAUMw2.js` berisi semua marker (drawer-scrim, drawer-close, aria-expanded,
  teks logout, Escape) dan live 0 error.
- Catatan: pesan "Command timed out after 900 seconds / Exit 143" yang muncul adalah
  server preview lokal (vite port 4174) yang dihentikan otomatis sistem — bukan error
  aplikasi; aplikasi live di web.app tidak terpengaruh.

## Task 9: Fitur operasi harian (search, sort, ringkasan harian, quick status) ✅
- Permintaan user: filter/urutkan tiap tabel, ringkasan kas harian di Dashboard,
  aksi cepat status pencairan tanpa buka form.
- Implementasi:
  1. `SearchBox` per halaman (state `queries[page]`), ikon ✕ hapus, persisten per tab.
  2. Hook `useSortable<T>` (generic): klik header `th.sortable`, toggle arah ▲/▼,
     dipakai di RKAS, Transaksi, BKU, Pencairan, Inventaris, Audit Trail.
  3. Strip harian Dashboard `.daily-strip` (3 kartu: in/out/net) terisi dari
     transaksi `posted` tanggal hari ini.
  4. Dropdown `status` di tabel Pencairan (`.status-select`) → `setDisbStatus()`
     update status + `paidDate` otomatis kalau `dicairkan` + toast + Audit Trail.
- Verifikasi iframe 390px (dev server + seed data):
  - Transaksi: sort Nominal asc/desc ✔, search 'atk' → 1 row ✔
  - BKU: sort Tanggal desc ✔ (2026-12-11 → 2026-12-05)
  - Pencairan: 2 dropdown status ✔, ubah Tahap II → dicairkan → paidDate=hari ini, toast, audit OK ✔
  - Dashboard: strip tampil 3 kartu, nilai Rp30.000.000 / Rp1.200.000 / Rp28.800.000 ✔
  - Semua 10 halaman 0 overflow, 0 console error.
- Detector `[]`, build sukses, deploy 16 file, live bundle `index-B46QJC-R.js`,
  live 0 error.

