# SIMBOPP YPM

![Deploy](https://github.com/kromdhoni/SIMBPOPP/actions/workflows/deploy.yml/badge.svg)

Sistem Informasi Manajemen BPOPP untuk SMK YPM 14 Sumobito. Aplikasi ini merupakan alat administrasi internal dan bukan pengganti aplikasi resmi BPOPP Pemerintah Provinsi Jawa Timur.

## Status saat ini
- Demo lokal: data tersimpan di localStorage browser yang sedang digunakan.
- Firebase: konfigurasi SDK disiapkan, tetapi autentikasi, sinkronisasi multi-user, dan Storage belum aktif sebelum proyek Firebase sekolah disiapkan dan integrasi repository diselesaikan.
- Jangan masukkan data keuangan riil ke demo lokal.
- Role switch demo hanya untuk uji tampilan, bukan kontrol keamanan produksi.

## Kebutuhan
- Windows 11
- Node.js LTS (20 atau lebih baru)
- npm
- Akun Google untuk membuat proyek Firebase

## Menjalankan di Windows PowerShell
```powershell
cd path\ke\simbopp-ypm
npm install
Copy-Item .env.example .env
npm run dev
```
Buka URL lokal yang ditampilkan Vite, biasanya http://localhost:5173.

## Konfigurasi Firebase
1. Buat proyek Firebase khusus sekolah melalui Firebase Console.
2. Tambahkan aplikasi Web dan salin konfigurasi ke `.env`.
3. Aktifkan Authentication > Email/Password.
4. Buat Cloud Firestore dan Storage.
5. Deploy rules/indexes: `firebase deploy --only firestore:rules,firestore:indexes,storage`.
6. Buat user melalui proses admin yang aman dan isi dokumen `users/{uid}` dengan `schoolId: "smk-ypm14-sumobito"` dan role yang disetujui.
7. Lengkapi integrasi Firebase Auth, Firestore repository, dan Storage sebelum digunakan multi-user. Jangan anggap pengisian `.env` saja sudah mengaktifkan sinkronisasi.

## Build dan Hosting
```powershell
npm run build
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only hosting
```
Alamat akan berbentuk `https://PROJECT_ID.web.app`. Deployment hanya dilakukan setelah pemeriksaan keamanan dan persetujuan sekolah.

**Sejak Desember 2026 deployment otomatis**: setiap push ke `main` di GitHub menjalankan gerbang (TypeScript, Vitest, production build) lalu deploy ke Firebase Hosting lewat GitHub Actions (`.github/workflows/deploy.yml`). Membutuhkan secret `FIREBASE_TOKEN` di repository (GitHub → Settings → Secrets and variables → Actions). Deploy manual `npm run deploy` tetap tersedia.

## Struktur
- `src/App.tsx`: halaman dan alur UI MVP.
- `src/types.ts`: tipe data.
- `src/pages/MasterDataPage.tsx`: halaman Master Data (identitas, pejabat, SK, kategori, aliran dana, akun).
- `src/pages/KuitansiPage.tsx`: halaman Kuitansi (wizard draft, tanda tangan, lunas).
- `src/pages/RpkBapkPage.tsx`: halaman RPK & BAPK (penutupan kas + pemeriksaan kas bulanan).
- `src/components/RkasPlanner.tsx`: planner RKAS berversi (pohon item, alokasi, alur status).
- `src/lib/rkas.ts`: logika RKAS berversi (migrasi ID-preserving, pohon, transisi, snapshot penand tangan).
- `src/lib/docs/`: generator dokumen (builder `build-*.ts` murni → `DocBody`; `render.ts` PDF/XLSX/DOCX; audience internal/dinas; `docx` lazy-load).
- `src/lib/validate/`: mesin validasi R1–R15 (aturan murni + `parseTerbilang`; menandai, tidak memperbaiki).
- `src/pages/AnomaliPage.tsx`: antrean anomali (filter, alur tinjau, Periksa Pembukuan, ekspor).
- `src/lib/format.ts`: format Rupiah dan perhitungan saldo.
- `src/lib/receipts.ts`: logika kuitansi (terbilang, nomor SEQ global per tahun, derivasi komponen BBJ/BM).
- `src/lib/ledger.ts`: view BKU otomatis per bulan + derivasi stream/akun transaksi.
- `src/lib/closing.ts`: logika RPK/BAPK (pecaahan uang, narasi terpilang, SK per periode, saldo akhir bulan).
- `src/lib/store.ts`: penyimpanan demo lokal dan audit UI (key `simbopp-ypm-data-v1`).
- `src/lib/masters.ts`: master data BPOPP (key `simbopp-ypm-masters-v1`; seed keputusan user, merge backward-compatible).
- `src/lib/firebase.ts`: inisialisasi Firebase SDK.
- `firestore.rules`, `storage.rules`: baseline aturan akses yang wajib ditinjau dan diuji.
- `firebase.json`, `firestore.indexes.json`: konfigurasi deploy.

## Batasan MVP
- Demo menyediakan dashboard, RKAS, transaksi, BKU internal, monitoring pencairan, inventaris, arsip lokal, laporan CSV, dan audit log lokal.
- Pengadaan multi-item, ekspor XLSX/PDF final, autentikasi Firebase, sinkronisasi cloud, serta audit trail server-side perlu dilengkapi sebelum produksi.
- Format BKU, komponen RKAS, dan LPJ harus disesuaikan dengan juknis BPOPP dan format resmi yang berlaku.
- Rules Firebase adalah baseline awal, bukan hasil audit keamanan. Uji dengan Firebase Emulator Suite dan review ahli sebelum menyimpan data riil.
