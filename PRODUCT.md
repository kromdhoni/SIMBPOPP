# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personel administrasi SMK YPM 14 Sumobito yang mengelola keuangan bantuan BPOPP Jawa Timur:

- **Operator** — petugas input harian: transaksi, nota/kuitansi, inventaris.
- **Bendahara** — memverifikasi dan mem-posting transaksi, memantau arus kas dan pencairan.
- **Kepala Sekolah** — meninjau realisasi dan laporan; tanpa hak mengubah data.
- **Administrator** — pengelola aplikasi: tahun anggaran, saldo awal, akun pengguna, reset data.

Semua pengguna berada di lingkungan sekolah: satu perangkat atau beberapa perangkat dengan koneksi internet, sering diakses dari laptop dan HP, pada jam sibuk administrasi di akhir bulan. Mereka bukan pengguna profesional desain; mereka perlu catatan yang jelas dan cepat, bukan antarmuka yang mencolok.

## Product Purpose

Alat administrasi keuangan internal untuk mencatat dan memantau rencana anggaran (RKAS), transaksi pemasukan-pengeluaran, Buku Kas Umum, tahapan pencairan dana, inventaris barang, dan arsip bukti transaksi, lalu menyusun rekap internal.

Success means: petugas dapat mencatat transaksi dan langsung melihat dampaknya pada arus kas serta realisasi anggaran tanpa berpindah aplikasi atau menghitung manual.

## Positioning

Aplikasi administrasi internal sekolah — **bukan** pengganti aplikasi resmi BPOPP Pemerintah Provinsi Jawa Timur. Rekap internal untuk keperluan sekolah; format pelaporan resmi mengikuti juknis BPOPP yang berlaku; penyesuaian dilakukan manual.

## Operating Context

- Rekap breakdown dan pelaporan keuangan sekolah dilakukan di akhir bulan, ketika banyak transaksi perlu direkap sekaligus.
- Data pengguna saat ini tersimpan di localStorage browser (mode demo). Sinkronisasi multi-user via Cloud Firestore belum diaktifkan.
- Bukti transaksi berupa PDF/JPG/PNG berupa nota atau kuitansi, diunggah sebagai arsip digital.
- Operator dan bendahara berada di lokasi yang sama, namun dapat menggunakan perangkat berbeda; role switch di aplikasi saat ini hanya simulasi tampilan, bukan kontrol keamanan produksi.
- Formalitas dokumen resmi BPOPP mengikat format BKU, komponen RKAS, dan LPJ — UI harus terlihat kredibel dan tidak seperti aplikasi mainan.

## Capabilities and Constraints

**Fungsi yang tersedia (MVP, 14 halaman):** Dashboard (statistik, grafik arus kas bulanan, ringkasan realisasi), RKAS berversi (plan awal/perubahan dengan status draft→diajukan→disahkan→dicabut, pohon kelompok/item, alokasi TW/bulan, snapshot penand tangan, migrasi eksplisit RKAS 2026 dengan ID item dipertahankan), Transaksi (pencarian + ekspor CSV; akun bank/kas, periode honor, transfer internal berpasangan dua leg), Kuitansi (nomor kanonik `{SEQ}/SMK-YPM14/BPOPP/{BBJ|BM}/{bulan romawi}/{tahun}` — SEQ global per tahun tidak dipakai ulang; terbilang otomatis; draft → ditandatangani → lunas), BKU (view otomatis per bulan: saldo sebelumnya, NO BUKTI tertaut kuitansi, saldo bank/kas/total; ekspor CSV/PDF/XLSX), RPK & BAPK (penutupan kas bulanan: isian ledger otomatis + rincian fisik + selisih wajib penjelasan; pemeriksaan kas: narasi kalender nyata, SK otomatis per periode, saldo BKU otomatis), Pencairan, Pengadaan & Inventaris, Arsip Digital (unggah maks. 10 MB), Laporan (realisasi per komponen), Audit Trail (append-only), Pengaturan (tahun anggaran, saldo awal, simulasi role, reset data), Master Data (identitas sekolah, pejabat & verifikasi SK, SK, kode belanja, kategori, satuan/bulan, aliran dana & rekonsiliasi, akun — CRUD dengan audit trail). Plus halaman login.

**Generator dokumen (Fase 4b):** RKAS, Kuitansi, BKU, RPK, dan BAPK dapat diunduh sebagai dokumen resmi per halaman — PDF (arsip final) + XLSX; Kuitansi juga DOCX (draft editable). Setiap dokumen punya dua varian audience (Internal sekolah vs Dinas) dengan kop & blok sah sesuai struktur resmi, nomor halaman "Halaman X dari Y", snapshot master data saat generate, dan pencatatan `DocumentArtifact` + audit per generate. Builder dokumen murni di `src/lib/docs/` (DocBody → renderer PDF/XLSX/DOCX).

**Mesin validasi R1–R15 (Fase 5):** halaman Anomali — tombol "Periksa Pembukuan" menjalankan 15 aturan validasi (nomor kuitansi unik, Σ=Jumlah=Terbilang, realisasi>pagu, konsistensi lintas dokumen, kalender nyata, SK per periode, dedupe impor, dll.) yang MENANDAI temuan (severity error/warning/info) tanpa pernah memperbaiki data. Antrean anomali: filter severity/status/aturan, alur tinjau (ditinjau/dikecualikan/diperbaiki + catatan), ekspor PDF/XLSX. Aturan murni di `src/lib/validate/` (deterministik, dedup key stabil).

**Batasan teknis yang harus dipertahankan:**
- React 19 + Vite 6 + TypeScript; `src/App.tsx` sebagai entry & pemilik state, halaman di `src/pages/`, komponen di `src/components/`, helper di `src/lib/`; CSS global di `src/styles.css`.
- Firebase Auth (email/password) sudah terhubung; data masih localStorage — dua key terpisah: `simbopp-ypm-data-v1` (transaksi & dokumen) dan `simbopp-ypm-masters-v1` (master data; merge backward-compatible, reset data tidak menghapus masters).
- Tanpa backend; tidak boleh menambah dependensi berat atau memindahkan state ke layanan baru dalam pekerjaan desain ini. Pengecualisan disetujui user (Fase 4b): package `docx` untuk DOCX kuitansi — di-LAZY-load (chunk terpisah, hanya diunduh saat tombol DOCX diklik; bundle utama tidak bertambah).
- Format Rupiah tanpa desimal; input numerik diparse aman (tidak boleh negatif).
- Antarmuka berbahasa Indonesia; istilah keuangan memakai nomenklatur BPOPP.

## Brand Commitments

- Nama produk: **SIMBOPP YPM** — Sistem Informasi Manajemen BPOPP untuk SMK YPM 14 Sumobito.
- Logo resmi **SIMBOPP YPM** terbaru (burgundy-emas, latar merah tua gradien dengan
  nameplate "SMK YPM14 Sumobito") adalah aset wajib yang utuh di sidebar dan halaman
  login, ditampilkan di atas kartu putih agar kontras dengan rail burgundy aplikasi.
- Aksen warna yang dikonfirmasi: **burgundy `#6E1122`**, diambil dari latar logo —
  dipakai dengan disiplin agar emas pada logo tetap menjadi satu-satunya warna hangat
  yang menonjol.
- Karakter: serius, formal, dan dapat dipercaya — mencerminkan dokumen resmi keuangan sekolah, bukan aplikasi consumer yang playful.

## Evidence on Hand

- Logo: `public/logo.png` (512×512) dan `public/icon-192.png` (192×192), dari file asli `Logo Pendidikan dan Keuangan BPOPP YPM.png` (1254×1254).
- Data aplikasi saat ini kosong (tanpa transaksi, RKAS, atau inventaris) — tidak ada data contoh nyata yang boleh dipakai sebagai referensi.
- Aplikasi sudah live di `https://simbpopp-ypm.web.app` dengan satu akun admin terverifikasi (`kromdhoni10@gmail.com`).
- README dan FIREBASE_SETUP.md di repo_menu mendokumentasikan batas MVP dan status integrasi Firebase.

## Product Principles

1. **C-scan before act** — petugas harus bisa melihat posisi Anggaran hari ini dalam satu layar, lalu langsung ditindaklanjuti.
2. **Satu sumber kebenaran** — angka di dashboard, BKU, dan laporan berasal dari transaksi yang sama; jangan pernah tampil dua angka berbeda untuk hal yang sama.
3. **Jejak audit tanpa friksi** — setiap perubahan tercatat otomatis, tetapi pencatatan tidak boleh terasa seperti paperwork.
4. **Formalitas yang hangat** — tampil kredibel seperti dokumen resmi, namun tenang dan jelas seperti iOS Settings.
5. **Jujur soal batas** — label dan catatan harus menyatakan kapan aplikasi masih dalam mode demo, agar petugas tidak keliru memasukkan data riil.

## Accessibility & Inclusion

Pengguna akhir adalah staf sekolah dengan perangkat beragam, termasuk HP dan koneksi lambat. Prioritaskan: kontras teks yang memenuhi WCAG AA pada latar burgundy dan putih, target sentuh minimal 44×44 px pada perangkat sentuh, tabel keuangan yang tetap terbaca saat di-zoom, dan navigasi yang berfungsi penuh tanpa hover.
