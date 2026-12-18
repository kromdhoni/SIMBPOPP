# SIMBOPP YPM — Design Record

## Arah: Buku Kas Harian

Aplikasi ini adalah buku kas yang terus berjalan: setiap halaman adalah satu halaman buku,
angka berderet dalam kolom rata, dan saldo berjalan menjadi tulang punggung yang selalu
terlihat. Arah ditetapkan dengan seed `seed:86a8b7c75f601d7f` dan tercatat di
`.impeccable/decision/surface-brief.md`.

Dekat dengan iOS Settings / iOS 16–17: permukaan solid, radius besar, bayangan lembut
berlapis, tipografi SF-like, tombol pil. Bukan Liquid Glass — angka keuangan harus tajam,
banyak perangkat sekolah tidak mendukung `backdrop-filter`, dan kontras WCAG AA harus
terjaga.

## Token

| Peran | Nilai | Fungsi |
|---|---|---|
| `--burgundy` | `#6E1122` | Aksen, rail, kartu Saldo Berjalan — diambil dari latar logo terbaru |
| `--burgundy-deep` | `#480713` | Hover dan bayangan |
| `--burgundy-soft` | `#8A2436` | Border fokus |
| `--burgundy-tint` | `#F5E7E9` | Permukaan tinted |
| `--kalkir` | `#F4EFE6` | Latar aplikasi, kertas buku kas |
| `--kertas` | `#FBF8F3` | Permukaan kartu |
| `--ink` | `#23201E` | Teks utama |
| `--hijau` | `#3E6B57` | Penerimaan |
| `--arsip` | `#8A5A16` | Pengeluaran / perhatian |
| `--rule` | `#DCD1C0` | Garis rambut buku |
| `--r-kartu` | `18px` | Radius kartu |
| `--bayang-2` | `0 1px 2px rgba(...,0.04), 0 6px 16px rgba(...,0.045)` | Bayangan halus |

Angka memakai `font-variant-numeric: tabular-nums` dan rata kanan. Kolom uang dipisah
dari kolom teks oleh satu garis rambut vertikal (`.rule-left`) — tulang punggung buku.
Logo terbaru SIMBOPP YPM (burgundy-emas, latar gradien `#B71341` → `#450106`)
selalu berdiri di atas kartu putih agar tidak menyatu dengan rail burgundy. Aset:
`public/logo.png` (512px) dan `public/icon-192.png` (192px), sumber
`Logo Aplikasi Pendidikan SIMBPOPP YPM.png`.

## Empat raise dari kontrak arah

1. **Realisasi meter** — ramp nada 11 tingkat; konflik (Realisasi > Plan) ditandai arsir
   silang 90° (`repeating-linear-gradient` 0° + 90°), bukan warna tambahan.
2. **Status pencairan** — status yang berubah sejak terakhir dibaca berkedip dan
   persists sampai pengguna menekan tombol "tandai sudah dibaca". Penanda tersimpan di
   `simbopp-ypm-seen-stages-v1` (tidak mengubah skema data).
3. **Mode fokus HP** — pada lebar ≤ 760px, transaksi difokuskan satu per satu dengan
   `scroll-snap-type: x mandatory`; seluruh kartu transaksi sudah termuat di rail.
4. **Arsip Digital** — thumbnail bukti memakai tekstur halftone (dot grid) seperti hasil
   pindai, bukan kotak abu-abu generik.

## Fitur laporan BPOPP

1. **Realisasi per komponen** — RKAS menampilkan Pagu, Realisasi, Sisa, dan %; Laporan
   menampilkan ramp per komponen + status "Sudah/Belum dilaporkan" untuk komponen dan
   transaksi, dengan daftar "Transaksi belum dilaporkan".
2. **Export PDF / XLSX / CSV** — Transaksi, BKU, Pencairan, dan Realisasi RKAS.
   PDF memakai `jspdf-autotable` v5 (header burgundy, nomor halaman), XLSX memakai `xlsx`.
   Keduanya dimuat lazy agar tidak memberatkan halaman utama.
3. **Filter periode tanggal** — Transaksi, BKU, Pencairan, dan Laporan.
4. **Lampiran dokumen per transaksi** — DocPicker di modal transaksi; tautan dua arah
   (`Transaction.documentIds` ↔ `DocumentItem.relatedId`), dengan lepas-pasang di Arsip.
5. **Pencairan terikat komponen RKAS** — `Disbursement.budgetId` + `component`,
   dipilih dari master RKAS saat input/edit.

## Animasi

`fadeInUp` untuk panel/kartu dengan stagger pada stat card, `slideInRight` untuk modal
dan kartu fokus, `fadeIn` untuk backdrop, transisi 0.15s pada kontrol, denyut halus pada
status berubah. Semua dimatikan oleh `@media (prefers-reduced-motion: reduce)`.
`@media print` mengubah permukaan menjadi solid hitam-putih agar laporan tetap terbaca.

## Pengaturan (diperluas)

Halaman Pengaturan sekarang menjadi panel pengelolaan aplikasi, bukan sekadar tahun anggaran:

- **Identitas** — nama aplikasi, nama sekolah, judul laporan (dipakai di header PDF).
- **Tahun anggaran** — tahun aktif dan saldo awal, keduanya masuk draft dan hanya tersimpan
  saat tombol **Simpan Pengaturan** ditekan.
- **Pejabat** — kepala sekolah, bendahara, operator; muncul sebagai baris tanda tangan di PDF.
- **Preferensi** — simulasi role (persisten) dan "Kurangi animasi" (menambah kelas
  `.reduce-motion` pada `<html>`).
- **Data & cadangan** — unduh cadangan JSON (data + pengaturan) dan pulihkan dari file JSON
  dengan validasi struktur + konfirmasi.
- **Ringkasan data** — jumlah tiap entitas dan waktu tersimpan terakhir.
- **Status** — indikator perubahan belum disimpan, tombol Batalkan, dan Reset data demo.

`src/lib/settings.ts` menyimpan pengaturan di `simbopp-ypm-settings-v1`, terpisah dari
`simbopp-ypm-data-v1`, sehingga reset data tidak menghapus identitas sekolah.

## Adaptasi Android (mobile web)

Aplikasi dipakai petugas di HP Android, jadi tata letak dipikirkan ulang untuk layar
sempit dan input jempol — bukan sekadar diperkecil:

- **Navigasi bawah** di ≤620px: 4 tujuan utama (Dashboard, Transaksi, BKU, Laporan)
  plus **Lainnya** yang membuka drawer berisi semua 10 menu (termasuk Pengaturan).
  Klik "Lainnya" lagi, klik area gelap di belakang (scrim), tombol ✕, atau tombol
  Escape menutup drawer; memilih menu langsung menutup drawer dan scroll ke atas.
  Hamburger disembunyikan di phone; drawer memuat tombol "Keluar dari aplikasi"
  berlabel penuh (ikon + teks).
- **Header satu baris**: subtitle disembunyikan, user chip dan tombol Keluar pindah ke
  drawer, tahun anggaran tetap sebagai chip ringkas.
- **FAB** (56px) di kanan bawah untuk aksi tambah pada 5 halaman data; tombol "Tambah"
  di header disembunyikan agar hemat ruang.
- **Form sebagai bottom sheet** (radius atas 20px, handle, `90dvh`, scroll) sehingga
  bisa dipakai satu tangan; input 16px mencegah zoom otomatis saat fokus.
- **Mode fokus transaksi aktif otomatis** di ≤760px — satu transaksi per kartu snap.
- **Target sentuh ≥48px** pada `(pointer: coarse)`; kolom pertama tabel melekat agar
  baris tetap dikenali saat tabel digeser horizontal.
- **Safe area** menggunakan `viewport-fit=cover` dan `env(safe-area-inset-*)` untuk
  notch/gesture bar Android; toast dan FAB naik di atas navigasi bawah.
- `@media (prefers-reduced-motion)` dan preferensi "Kurangi animasi" mematikan efek.

Diverifikasi pada viewport 390px dan 360px via iframe berukuran ponsel: 10 halaman
tanpa overflow horizontal, 0 console error, label nav bawah tidak terpotong.

### Fitur operasi harian (Task 9)

- **Pencarian per halaman** (`SearchBox`): kotak pencarian tersimpan per menu, tidak
  ikut tersaring saat pindah tab. Ikon ✕ hapus cepat.
- **Pengurutan kolom tabel**: klik header kolom untuk mengurutkan, klik lagi arah
  sebaliknya (▲/▼). Berlaku di RKAS (9 kolom), Transaksi (6), BKU (5), Pencairan (6),
  Inventaris (7), Audit Trail (6), dan Laporan (realisasi tidak sort — kartu statis).
- **Ringkasan kas harian** di Dashboard (3 kartu ringkas di atas statistik):
  Pemasukan hari ini, Pengeluaran hari ini, Bersih (pemasukan − pengeluaran) + jumlah
  transaksi hari itu. Update otomatis dari transaksi `posted`.
- **Aksi cepat status pencairan**: dropdown `status` langsung di baris tabel
  (direncanakan → diajukan → diproses → dicairkan → perlu tindak lanjut). Pilih →
  simpan otomatis, `paidDate` terisi jika dicairkan, toast konfirmasi, catat Audit
  Trail — tanpa buka modal.
- Semua fitur diuji di iframe 390px: sort naik/turun berfungsi, search filter real-time,
  strip harian menampilkan angka benar, dropdown status berubah & persist, 0 error.

## Catatan implementasi

- `rupiahInput` menerima angka polos, berformat (`8.450.000`), dan ber-mata uang.
- Edit modal menampilkan nilai dari entitas; `saveEdit()` memakai fallback `pick()` untuk
  field yang tidak disentuh, sehingga menyimpan tanpa mengubah apa pun tetap aman.
- Data demo tersimpan di `localStorage` (`simbopp-ypm-data-v1`). Sinkronisasi Firestore
  masih TODO. Role disimulasikan client-side (`canEdit = role !== 'kepala_sekolah'`).
- Bundle awal: ~179 kB gzip (turun dari ~325 kB) berkat lazy loading chart dan export.
