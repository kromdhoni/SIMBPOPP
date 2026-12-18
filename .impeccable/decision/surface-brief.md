# Surface Brief — SIMBOPP YPM Admin Shell

## Scope and visitor mode

Scope: seluruh shell aplikasi SIMBOPP YPM — 10 halaman admin (Dashboard, RKAS, Transaksi, BKU,
Pencairan, Pengadaan & Inventaris, Arsip Digital, Laporan, Audit Trail, Pengaturan) plus layar
Login. Bukan satu halaman; ini Design System yang berlaku di semua permukaan.

Visitor mode: **Operate**. Datang untuk menyelesaikan tugas administrasi keuangan, bukan untuk
menilai tampilan. Karena itu shell harus bisa dibaca sebelum dunia visualnya terlihat.

## Audience, job, action, proof, constraints

- Audience: staf administrasi SMK YPM 14 Sumobito (operator, bendahara, kepala sekolah, admin).
  Bukan desainer. Bahasa Indonesia, istilah nomenklatur BPOPP.
- Job: catat transaksi, lihat dampak ke arus kas dan realisasi anggaran, rekap, simpan bukti.
- Action/task: mencatat transaksi / item RKAS / pencairan / inventaris / mengunggah bukti,
  lalu memverifikasi angka di BKU dan Laporan.
- Proof/content: angka Rupiah tanpa desimal, saldo berjalan, persentase realisasi, status
  (posted / void / stage pencairan), jejak audit. Semua harus terbaca di layar pertama.
- Constraints: React 19 + Vite 6 + TypeScript. CSS global di `src/styles.css`, markup di
  `src/App.tsx`. Tanpa dependensi berat. Data masih localStorage (mode demo). Target sentuh
  minimal 44px. Kontras teks harus memenuhi WCAG AA pada latar marun dan kalkir.

## Chosen direction and memorable moment

Arah: **Buku Kas Harian** — aplikasi ini adalah buku kas yang terus berjalan.

Momen yang diingat: **kolom Saldo yang menjadi tulang punggung.** Di setiap halaman yang
memakai uang, angka rupiah tidak pernah menebar — ia berderet di satu kolom rata kanan yang
dipisahkan garis rambut vertikal, dan kartu "Saldo Berjalan" ditandai sebagai tulang punggung
buku (kartu marun solid di antara kartu putih). Ketika petugas memindai layar, mereka membaca
kolom saldo lebih dulu, persis seperti bendahara membaca buku kas.

Signature move lain yang menyatu: **garis buku** — satu struktur garis rambut yang mengorganisasi
seluruh layar (batas stat row, header tabel, pembatas baris), dengan label sekunder bertracking
luas yang behaves seperti margin catatan di buku.

### Empat raise dari Tantangan yang ditolak

1. **DARI ZONE-SHEETS** — meter Realisasi memakai ramp nada sebelas tingkat, dan konflik
   Realisasi di atas Plan ditandai arsir silang 90 derajat, bukan warna tambahan.
2. **DARI GATE-BOARD** — status pencairan yang berubah akan berkedip dan bertahan sampai dibaca,
   sehingga perubahan tahap tidak pernah terlewat.
3. **DARI FEED-VERTICAL** — di layar HP, transaksi dapat difokuskan satu per satu dengan gulir
   snap penuh dan pratinjau transaksi berikutnya sudah termuat.
4. **DARI BITMAP-SPECIMEN** — thumbnail bukti di Arsip Digital memakai tekstur halftone seperti
   hasil pindai, bukan kotak abu-abu generik.

## Direction contract

**THESIS.** Aplikasi ini adalah buku kas yang terus berjalan: setiap halaman adalah satu halaman
buku, angka berderet dalam kolom rata, dan saldo berjalan menjadi tulang punggung yang selalu
terlihat. Ia menolak arrangement default kategori ini — empat kartu statistik melayang di atas
sidebar generik dengan tombol biru — dengan menjadikan buku itu sendiri yang menjadi shell.

**OWN-WORLD.** Palet: marun pekat `#4A1620` (rail dan tinta aksen), kertas kalkir `#F4EFE6`
(ground aplikasi), hitam tinta `#23201E` (teks), hijau buku tua `#3E6B57` (penerimaan), kuning
arsip `#A9741F` (void dan peringatan). Material: kertas kalkir, tinta marun, garis buku tulis.
Bahasa komponen: kartu solid 15-16px radius di atas ground kalkir, garis rambut `#DCD1C0`
sebagai satu-satunya pemisah, tipografi humanist netral dengan angka tabular rata kanan, label
sekunder kecil bertracking lebar, dan satu garis vertikal sebagai tulang punggung kolom uang.
Logo hijau-emas duduk di kartu putih bundar di atas rail marun.

**STORY.** Petugas Understands bahwa aplikasi ini adalah alat kerja resmi sekolah, believes
bahwa setiap angka yang tampil berasal dari satu sumber kebenaran yang sama, dan does mencatat
transaksi lalu langsung melihat dampak ke saldo dan realisasi tanpa berpindah aplikasi. Tidak
ada angka yang dekoratif; setiap elemen punya pekerjaan.

**FIRST VIEWPORT.** Rail marun di kiri (258px) berisi logo di kartu putih, nav 10 bagian, dan
status DEMO MODE di kaki. Top bar kalkir-putih dengan judul halaman, subjudul sekolah + tahun
anggaran, pemilih tahun, dan user chip. Di area kerja: empat stat card dalam satu baris —
Anggaran RKAS, Dana Diterima, Pengeluaran, dan **Saldo Berjalan sebagai kartu marun solid
(tulang punggung)**. Di bawahnya dua kolom: panel "Arus Kas Bulanan" dengan grafik batang 12
bulan (penerimaan hijau buku, pengeluaran kuning arsip) dan panel "Ringkasan Realisasi" dengan
angka 43% besar, meter ramp sebelas tingkat, dan empat baris ringkasan. Di bawah: panel
"Transaksi Terbaru" dengan kolom Nominal yang dipisahkan garis vertikal. Compose dari atas ke
bawah: identitas → posisi hari ini → sumber angka → catatan kepatuhan.

**FORM.** Buku Kas Harian. Posisi: kartu **pick** di tangan yang deal (grounded kandidat #2
dari daftar grounded sendiri), bukan challenger katalog. SEED REFERENCE: `seed:86a8b7c75f601d7f`.
Build path: code-led.

**FINISH.** unreviewed and undocumented is unfinished; this build ends with the finish review,
the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Unresolved decisions

- Data masih localStorage; sinkronisasi Firestore belum dikerjakan dan tidak boleh disentuh
  dalam pekerjaan desain ini.
- Role switch tetap simulasi client-side (`canEdit = role !== 'kepala_sekolah'`). Binding role
  ke akun Firebase adalah pekerjaan terpisah yang belum disepakati.
- Status "perlu tindak lanjut" pada pencairan perlu konfirmasi apakah kata ini dipakai BPOPP
  atau harus diganti dengan istilah lain.
