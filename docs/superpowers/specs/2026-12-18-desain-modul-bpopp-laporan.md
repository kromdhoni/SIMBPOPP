# Desain: Modul Pelaporan BPOPP Terintegrasi — SIMBOPP YPM

- **Tanggal:** 2026-12-18
- **Status:** DISETUJUI user (lihat bagian 10, Rekaman Keputusan). Satu konfirmasi tersisa: provenans data awal pejabat (bagian 3.1) — menunggu verifikasi SK.
- **Permintaan user:** merancang fitur + model data agar RKAS, RPK, kuitansi, BKU, RPK bulanan, dan BAPK dihasilkan otomatis dari input transaksi yang sama; validasi MENANDAI anomali (tidak memperbaiki diam-diam).
- **Basis:** pembacaan langsung 7 dokumen sumber (RKAS 2026 pdf+xlsx, RKAS BPOPP MANUAL xlsx, KUITANSI docx, BKU pdf, RPK xlsx, BAPK xlsx). Temuan per dokumen di bagian 2.

## Prinsip yang dikunci user (2026-12-18)

> "Satu sumber transaksi, banyak keluaran laporan, tidak ada koreksi otomatis, dan seluruh perubahan dapat ditelusuri. SIMBOPP harus menjadi sistem administrasi pendamping yang menjaga integritas pembukuan, bukan sekadar aplikasi pembuat dokumen."

Konsekuensi desain: (1) transaksi posted = sumber kebenaran tunggal; (2) semua dokumen = turunan + snapshot; (3) mesin validasi hanya menandai (status `open`), perbaikan selalu oleh manusia + Audit Trail; (4) dokumen terbit memakai snapshot data saat itu.

---

## 1. Ringkasan eksekutif

Satu kali input transaksi → berbagai keluaran dokumen. Tulang punggungnya: **transaksi posted adalah satu-satunya sumber kebenaran**; BKU, RPK bulanan, BAPK, kuitansi, dan laporan adalah **turunan** yang dihitung/diformat dari transaksi + input tambahan yang tak terhindarkan (rincian fisik uang untuk RPK/BAPK, tanda tangan, nomor kuitansi). Mesin validasi berjalan terus-menerus dan menaruh temuan di antrean **Anomali** untuk ditinjau pengguna.

Dua hal yang ditemukan di dokumen sumber dan membentuk model — keduanya kini **diputuskan user** (detail bagian 10):

1. **Dua aliran pembukuan terpisah.** BKU (cloud.disdikjatim.com) melacak dana BPOPP Tahap 1 Rp236.732.832 (cair 26 Mei 2026) → **ledger utama**. Jejak Rp52.137.588 di RPK/BAPK (saldo bank Mei; TOTAL Juni Rp23.461.000 vs saldo BKU Juni Rp105.600.000) → **aliran terpisah berstatus `belum direkonsiliasi`**. Saldo tidak digabungkan; Rp52.137.588 tidak dianggap pencairan kedua tanpa bukti; tersedia fitur rekonsiliasi.
2. **Identitas penandatangan tidak konsisten antar-dokumen** ("SMA-YPM3" vs "SMK YPM 14"; Riza Ari Wahyuni vs Elok Mutoharoh; Nur Said vs H. Maskuri). → Master data `Official` dengan varian nama + periode jabatan (`validFrom`/`validTo`) + status verifikasi SK; dokumen terbit memakai snapshot. Data awal menunggu konfirmasi user (bagian 3.1).

## 2. Temuan per dokumen sumber (bukti)

### 2.1 RKAS 2026 (pdf + xlsx, format resmi)
- Hierarki: **Kelompok** (1.5 PENGADAAN/PEMELIHARAAN SARANA PRASARANA = Rp78.332.832; 1.6 JASA GTT/PTT = Rp158.400.000) → **Kode belanja** (5.2.3.2.8.0.1 BELANJA MODAL PERALATAN MESIN; 5.2.1.0.4.0.1 BELANJA PEGAWAI) → **item** (URAIAN, VOLUME, SATUAN, H. SATUAN, JUMLAH). TOTAL Rp236.732.832 ✓.
- Kop: DINAS PENDIDIKAN PROVINSI JAWA TIMUR / CABANG DINAS WILAYAH KAB. JOMBANG / LAPORAN RKAS BPOPP / TAHUN ANGGARAN 2026 / 20540318 SMK YPM 14 SUMOBITO + "Halaman X Dari Y".
- Blok sah: "Telah Di Verifikasi Dan Di Sahkan Oleh" — Kepala Cabang Dinas WILKAB Jombang (EKO REDJO SUNARIYANTO, S.Pd., M.Pd., NIP 197003161994121004), Kepala Sekolah (NUR SAID, S.Pd), Bendahara Dana BPOPP (ELOK MUTOHAROH); "Wilayah Jombang, 20 Januari 2026".
- **Anomali terkonfirmasi:** honor OKTOBER 2026 tercatat DUA KALI di versi pdf (satu "240 GURU/JAM", satu "240 JAM/GURU") sementara xlsx memuat "HONORARIUM KEPALA SEKOLAH JULI–DESEMBER" sebagai gantinya — kedua versi berjumlah sama (Rp158,4 jt) dengan komposisi berbeda; typo bulan "NOPEMBER", "PEBRUARI"; satuan tidak konsisten "JAM/GURU" vs "GURU/JAM" vs "JAM/JAM"; unit ganda "BUAH/BUAH", "SET/SET".

### 2.2 RKAS BPOPP MANUAL (xlsx, 8 sheet: Sheet1, 2024, 2025, 2025 TAMBAHAN, 2025 TAMBAHAN (2), RKAS 2026, RKAS 2026 (2), RKAS Perubahan 2026)
- **Sheet1 "RKA BPOPP TAHUN 2026":** total Rp84.840.000, alokasi per BULAN (Jan–Des) dengan header TW (TW1=16.768.575,6; TW2=29.345.007,3; TW3=20.960.719,5; TW4=16.768.575,6). Kategori romawi: I. Kegiatan Pembelajaran dan Ekstrakurikuler; II. Kegiatan Evaluasi Pembelajaran; III. Kegiatan Literasi Sekolah; IV. Kegiatan yang tidak dibiayai BOSP; V. Belanja Modal Peralatan dan Mesin.
- **Sheet 2024/2025/TAMBAHAN:** kolom No | Nama Barang | jumlah | Harga | tw1..tw4; seksi per kode belanja (5.2.2.2.7.0.1, 5.2.3.2.8.0.1, 5.2.3.2.8.0.2) dengan sub-header "TRIWULAN 1–4"; "PAGU 2025 RP. 22.750.000"; ada baris selisih negatif (522.000; 5.113.500; −1.347.500; −1.078.000).
- **Sheet "RKAS 2026" & "RKAS Perubahan 2026":** header pagu TW1=10.428.588, TW2=18.248.000, TW3=13.034.000, TW4=10.427.000, total K2=52.137.588 ✓ (sesuai fakta user). Kategori: 1.1 KEGIATAN PEMBELAJARAN DAN EKSTRAKURIKULER; 1.3 KEGIATAN EVALUASI PEMBELAJARAN; 1.4 PENYEDIAAN ALAT/BAHAN/MEDIA PEMBELAJARAN; 1.5 PENGADAAN... SARANA PRASARANA (1.2 tidak ada). Kode belanja 5.2.2.2.7.0.1 / 5.2.3.2.8.0.1.
- **Anomali terkonfirmasi:** `#REF!` di sel K119 sheet "RKAS 2026 (2)"; tanggal terselip di kolom tw ("28 Januari 26", "30 Januari 26" di G57–G59); baris bernilai tapi alokasi 0 (shuttlekock, banner, honor penceramah H78–H82); typo "Ekstra Batminton", "Eksta Banjari", "Kosumsi"; dua sheet ("RKAS 2026" vs "RKAS Perubahan 2026") berisi pagu sama dengan item berbeda → versi awal vs perubahan disimpan terpisah (keputusan user ✓).

### 2.3 KUITANSI BPOPP 2026 SEMESTER GENAP (docx, ±100 kuitansi, satu tabel per kuitansi)
- Field per kuitansi: **NO. BKU/HAL** (contoh `001/SMA-YPM14/BPOPP/BM/I/2026`, `002/SMA-YPM3/BPOPP/BBJ/TW1/2026`), **Komponen Pembiayaan** (1. BBJ / 1. BM), **JENIS KEGIATAN** (1.1 Kegiatan Pembelajaran & ekskul; 1.5 Pengadaan... Sarana Prasarana; 1.7 Bahan/Alat/Media Pembelajaran), **Terima dari** ("Kepala SMA YPM 3 SUMOBITO"), **Terbilang** (dikelilingi `#`), **Untuk Pembayaran** (beberapa baris: uraian (jumlah × harga) = subtotal), **Jumlah** (Rp), tanggal "Jombang, DD Month YYYY", blok tanda tangan 3 kolom: "Setuju dibayar / Kepala SMA YPM 3 SUMOBITO: MASKURI, S.Ag" | "Lunas dibayar tgl... / Bendahara BPOPP: RIZA ARI WAHYUNI, S.Pd" | "Penyedia/Yg. Menerima: [nama]".
- **Anomali terkonfirmasi:**
  - **Nomor berulang:** `002/.../TW1/2026` dipakai ulang di Januari dan Februari; `002/.../TW2/2026` muncul untuk ≥3 kuitansi berbeda; seri 002–009 di-restart per triwulan; `006/TW1` muncul di tengah bagian TW2 (kode triwulan tidak sesuai tanggal).
  - **Fotocopy Soal PAS (030/TW2):** uraian "6 lbr x 500 x 75 siswa = 225.000", terbilang "Satu Juta Seratus Lima Puluh Ribu" (1.150.000), Jumlah Rp3.150.000 — tiga nilai berbeda. (RKAS Perubahan: 14 × 225.000 = 3.150.000 → "Jumlah" mengikuti RKAS, terbilang salah ketik.)
  - **Pelunasan lebih awal dari kuitansi:** kuitansi 13 Juli 2026 dan 28 Juli 2026 (seri TW3) semuanya "Lunas dibayar Tgl. 28 Juni 2026".
  - **Ketidaksesuaian segmen:** `001/.../BM/I/2026` tetapi Komponen Pembiayaan "1. BBJ".
  - **Identitas:** segmen nomor "SMA-YPM3" (kecuali kuitansi pertama "SMA-YPM14"), "Terima dari: Kepala SMA YPM 3 SUMOBITO", bendahara "RIZA ARI WAHYUNI, S.Pd" — padahal sekolahnya SMK YPM 14 SUMOBITO (20540318) dan bendahara di dokumen lain ELOK MUTOHAROH.
  - **Judul vs isi:** dokumen berjudul "SEMESTER GENAP" tapi memuat TW1–TW4 (Jan–Des = setahun penuh) → keputusan user: judul tidak dipakai sebagai dasar pengelompokan.
  - Varian penulisan: "JENIS KEGIATAN" vs "Jenis Kegiatan"; "tgl." vs "Tgl." vs kosong (bertitik-titik); "Jombang, " kadang ada kadang tidak; spasi ganda pada tanggal; "Seratus dua puluh Empat Ribu" (huruf campur); typo "Batminton", "naskas", "TraJenis Kegiatan"; nilai "a.n." berbeda dengan penerima (Honor TSM a.n. Sudiarto tapi penerima M. Taufiqur Rohman).

### 2.4 Pencatatan BKU (pdf, cetakan dari cloud.disdikjatim.com, 2 halaman)
- Kolom: **TGL TRANSAKSI | NO BUKTI | URAIAN | PENERIMAAN | PENGELUARAN | SALDO**, dengan seksi "BULAN [Nama]" + baris "SALDO SEBELUMNYA" per bulan.
- Baris pertama: 26-05-2026, no bukti `35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026`, "Pencairan Dana BPOPP Tahap 1", PENERIMAAN 236.732.832 ✓ (sesuai fakta user). Hari yang sama: "Tarik Tunai" (PENGELUARAN 236.732.832, saldo kosong) + "Perpindahan Dana Bank" (PENERIMAAN 236.732.832, saldo 236.732.832) → transfer bank→kas dicatat berpasangan, saldo total tidak berubah.
- Nomor bukti kuitansi di BKU memakai sufiks romawi per-seri (BBJ/I..XII, BM/I..IX), bukan TW1–4 seperti docx; `025` (November) memakai `BBJ/X`; PTT Juni memakai ulang `BBJ/I,II,III`; ada nomor dengan segmen ganda kosong (`006//SMA-YPM14/`, `014//SMA-YPM14/`).
- **Anomali terkonfirmasi:** "BANK SAMPAH BOTOL PLASTIK" dicatat 3× (Juni 1.800.000; September 1.800.000 + 1.467.168) padahal RKAS hanya 2 × 900.000 = 1.800.000; "KOMPUTER SET" 2× (Juni & September, masing-masing 7.532.832) padahal RKAS 1×; saldo akhir 12-12-2026 kosong; footer "SALDO BANK : KAS : TOTAL :" kosong; "NOPEMBER" di uraian November.

### 2.5 RPK SMK YPM (xlsx, 12 sheet bulanan "REGISTRASI PENUTUPAN KAS")
- Field: Tanggal Penutupan Kas; Nama Penutup Kas (ELOK MUTOHAROH); **Tanggal Penutupan Kas Yang Lalu** (rantai: penutupan bulan N menunjuk tanggal penutupan bulan N−1); a. Jumlah Penerimaan; b. Jumlah Pengeluaran; c. Saldo BKU; d. Saldo Kas; e. Selesih [*sic* — Selisih].
- "Terdiri Dari": lembar uang kertas pecahan 100.000/50.000/20.000/10.000/5.000/2.000/1.000 (sheet Jan–Apr hanya sampai 2.000; Mei+ menambah 1.000 — template tidak seragam) → JUMLAH kertas; Uang Logam; Saldo Bank; Uang Muka Kegiatan; Pajak Belum Setor (/varian "BelumSetor") → JUMLAH; TOTAL; "Perbedaan: ( )" + "Penjelasan Perbedaan"; tanda tangan "Jombang, [tanggal] / BENDAHARA PENGELUARAN PEMBANTU / BPOPP SMK YPM 14 SUMOBITO / ELOK MUTOHAROH".
- Rumus teramati: c = a − b (saldo bulan berjalan = penerimaan − pengeluaran, bukan carry-over); TOTAL = JUMLAH kertas + (uang logam + bank + muka + pajak); Perbedaan = TOTAL − (Saldo Kas + Saldo Bank) = 0 di semua bulan terisi.
- Data: Jan–Apr nol semua; Mei: Saldo Bank 52.137.588 (= pagu RKAS Perubahan) tapi a–e nol; Juni: a=35.000.000, b=28.676.588, c=d=6.323.412, kertas 6.323.000 (63×100k+1×20k+1×2k+1×1k) + logam 412 + bank 17.137.588 → TOTAL 23.461.000; Jul: c=5.959.412, TOTAL 23.097.000; Agu: c=5.959.412 (b=0), TOTAL 23.097.000; Sep: a=23.097.000, b=8.670.000, c=14.427.000, bank=0 → TOTAL 14.427.000; Okt/Nov: 900.000; Des: 0.
- **Anomali terkonfirmasi:** bank 17.137.588 hilang antara Agu→Sep dengan pengeluaran hanya 8.670.000 (tidak ada entri transfer/pengeluaran sepadan); Mei a–e nol padahal TOTAL 52.137.588; typo "Selesih", "Pajak BelumSetor"; rantai tanggal penutupan harus divalidasi (penutupan N−1 = "Tanggal Penutupan Kas Yang Lalu" bulan N).

### 2.6 BAPK SMK YPM (xlsx, 12 sheet bulanan "BERITA ACARA PEMERIKSAAN KAS")
- Narasi otomatis: "Pada hari ini [Hari], [Nama Hari] Tanggal [terbilang tanggal] Bulan [terbilang bulan] Tahun ... yang bertanda tangan di bawah ini:" — placeholder "Hari ini" tertulis literal di semua sheet.
- Pihak: pemeriksa **H. MASKURI, S.Ag** dengan jabatan tertulis "Kepala SMK YPM 14 SUMOBITO" (Jan–Jun); dasar **SK Kepala Dinas Pendidikan Prov. Jawa Timur tanggal 15 Juni 2026 Nomor 400.3/3336/101.01/2026**; bendahara **ELOK MUTOHAROH** ("Bendahara BPOPP SMK YPM 14 SUMOBITO") dengan SK bendahara **4604/104/12/37/SK/VII/2025** (sheet Jan–Jun) dan **4786/104/12/37/SK/VII/2026** (sheet Jul–Des) ✓ (sesuai fakta user — SK terpilih per periode).
- Baris a–g: a. Uang Tunai; b. Saldo Bank; c. Uang Muka Kegiatan; d. Pajak Belum Setor; e. SALDO Menurut KAS; f. SALDO Menurut BKU; g. Selisih. Rumus teramati: e = a+b+c+d; g = e − f.
- Blok tanda tangan: "KEPALA SMA YPM 3 SUMOBITO / H. MASKURI, S.Ag" ← inkonsistensi (sekolah lain + bendahara ditulis "ELOK MUTOHATOH" di baris nama sementara "ELOK MUTOHAROH" di narasi).
- Data: Jan–Mei semua 0; Jun: tunai 6.323.412 + bank 17.137.588 → KAS=BKU=23.461.000, selisih 0; Jul: layout sheet berbeda (baris "a. Uang Tunai" tidak ada; KAS=BKU=17.137.588 = bank saja, tunai 5.959.412 tidak terhitung → tidak konsisten dengan RPK Jul TOTAL 23.097.000); Agu: 5.959.412+17.137.588=23.097.000 ✓; Sep: 14.427.000 ✓; Okt/Nov: 900.000 ✓; Des: kosong (sel bank tidak terisi).
- **Anomali terkonfirmasi:** tanggal terpilang "Selasa Tanggal Tiga Puluh Bulan Maret" (30 Maret 2026 = Senin; Selasa = 31 Maret — hari dan angka tidak cocok); BAPK Jan–Mei bertanggal sebelum SK pemeriksaan terbit 15 Juni 2026; BAPK Jul tidak konsisten dengan RPK Jul; "SALDO Menurut BKU" ≠ saldo BKU aplikasi (23.461.000 vs 105.600.000 per Juni) → bukti dua pembukuan berbeda (diputuskan: aliran terpisah, bagian 10.1).

## 3. Model data

Notasi: entitas **Bold**, field penting `nama: tipe`. Relasi ditulis `A 1—* B`.

### 3.1 Master data
- **SchoolIdentity** — `schoolCode: "20540318"`, `receiptSchoolCode: "SMK-YPM14"` (segmen nomor kuitansi — keputusan user), `schoolName: "SMK YPM 14 SUMOBITO"`, `authority` (Dinas Pendidikan Prov. Jawa Timur), `office` (Cabang Dinas Wilkab Kab. Jombang), `city: "Jombang"`. Dipakai di kop semua dokumen.
- **Official** (orang) — `id`, `names: {canonical, variants[]}` (menangkap "Elok Mutoharoh"/"Elok Mutohatoh"), `positions: {role, validFrom, validTo, verificationStatus}[]`, `nip?`. Peran: `kepala_sekolah`, `bendahara_bopp`, `bendahara_pengeluaran_pembantu`, `pemeriksa`, `kepala_cabang`, `operator`. **Semua jabatan punya periode berlaku; dokumen terbit memakai snapshot saat pembuatan.**
  - **Data awal (KEPUTUSAN USER 2026-12-18 — status "menunggu verifikasi SK"):**

    | Jabatan | Nama | Status | Provenans |
    |---|---|---|---|
    | Kepala sekolah | H. Maskuri, S.Ag | aktif sementara | Keputusan user. **Catatan bukti:** tidak muncul sebagai kepala di 7 dokumen; RKAS (20 Jan 2026) & BKU (15 Des 2026) menandatangani NUR SAID, S.Pd. |
    | Bendahara BPOPP | Alfira Tri Emalia, S.Sos | aktif sementara | Keputusan user. **Catatan bukti:** nama ini tidak muncul di 7 dokumen (pencarian 0 hasil); BKU/RPK/BAPK menyebut ELOK MUTOHAROH. |
    | Pemeriksa kas | H. Maskuri, S.Ag | aktif | BAPK (jabatan tertulis "Kepala SMK YPM 14") — orang sama dengan kepala sekolah → ditandai R12 (rangkap jabatan), bukan diblokir. |
    | Kepala sekolah (historis) | Nur Said, S.Pd | historis | Penanda tangan RKAS 2026 & BKU. |
    | Bendahara (historis) | Elok Mutoharoh (varian: Elok Mutohatoh) | historis | BKU, RPK 12 bulan, BAPK, RKAS. |
    | Bendahara (template lama) | Riza Ari Wahyuni, S.Pd | historis — JANGAN dipakai otomatis | Template kuitansi lama. |

  - ⚠️ Konfirmasi provenans pejabat masih menunggu user (lihat bagian 10, butir B) — tabel di atas merekam keputusan user apa adanya, dengan catatan bukti yang jujur.
- **Decree** (SK) — `id`, `kind: 'pemeriksaan_kas' | 'pengangkatan_bendahara'`, `number`, `date`, `issuer`, `validFrom`, `validTo`. Seed: 400.3/3336/101.01/2026 (15 Juni 2026); 4604/104/12/37/SK/VII/2025 (Jan–Jun); 4786/104/12/37/SK/VII/2026 (Jul–Des). BAPK memilih SK secara otomatis dari tanggal dokumen. SK kepegawaan pejabat baru (Maskuri/Alfira) ditambahkan setelah verifikasi.
- **ExpenseCode** (kode belanja) — seed: `5.2.1.0.4.0.1` Belanja Pegawai; `5.2.2.2.7.0.1` Belanja Barang dan Jasa; `5.2.3.2.8.0.1` Belanja Modal Peralatan Mesin; `5.2.3.2.8.0.2` Belanja Modal Aset Tetap Lainnya.
- **ActivityCategory** (kategori kegiatan) — `canonicalCode`, `label`, `aliases[]`, `formatMapping: {official?: string, tw?: string}`. Seed dengan pasangan alias teramati: 1.1 Kegiatan Pembelajaran & Ekstrakurikuler; 1.3 Kegiatan Evaluasi Pembelajaran; **1.4 Penyediaan Alat/Bahan/Media Pembelajaran ≡ 1.7 Bahan/Alat/Media Pembelajaran** (alias!); 1.5 Pengadaan/Pemeliharaan Sarana Prasarana; 1.6 Jasa GTT/PTT; varian romawi I–V (Sheet1) dipetakan sebagai alias.
- **UnitMaster** — kanonik + alias: buah, set, kotak, rim, lembar, meter, botol, tabung, orang, jam, bulan, lusin, ekssemplar…; alias teramati "slop", "GURU/JAM"↔"JAM/GURU"↔"JAM/JAM", "BUAH/BUAH", "SET/SET".
- **MonthMaster** — nama bulan kanonik Indonesia + alias typo yang known ("NOPEMBER"→November, "PEBRUARI"→Februari, "Nopember").
- **Account** (akun dana) — `id`, `streamId`, `type: 'bank' | 'cash'`, `name`, `reference?`, `openingBalance`.

### 3.2 Perencanaan
- **FiscalYear** — `year: 2026`. Dasar periode pembukuan (keputusan user: tahun anggaran, bukan judul semester dokumen).
- **FundingStream** (sumber dana) — **KEPUTUSAN USER: dua aliran terpisah, saldo tidak digabungkan.**
  - `main`: `name: "BPOPP Tahap 1"`, `totalAmount: 236732832`, `receivedDate: 2026-05-26`, `disbursementRef: "35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026"`, `rkasFormat: 'official'`, `status: 'active'` → **ledger utama**.
  - `legacy-52jt`: `name: "Jejak RPK/BAPK (belum direkonsiliasi)"`, `totalAmount: 52137588` (sebagai pagu perencanaan, BUKAN pencairan — tidak ada `receivedDate`/`disbursementRef` tanpa bukti), `rkasFormat: 'tw'`, `status: 'unreconciled'` → menampung riwayat impor RPK/BAPK/RKAS Perubahan.
  - Aturan: transaksi tidak boleh lintas-stream tanpa keputusan rekonsiliasi; agregat saldo hanya per stream.
- **Reconciliation** (rekonsiliasi aliran) — `id`, `streamId`, `question` (dana terpisah? pagu perencanaan? pencatatan lama keliru?), `evidence[]`, `conclusion: 'separate_fund' | 'planning_ceiling' | 'old_error' | 'pending'`, `resolutionNote`, `resolvedBy?`, `resolvedAt?`. Fitur menentukan nasib angka Rp52.137.588 (keputusan user 1.1).
- **BudgetPlan** (RKAS per versi) — `id`, `year`, `streamId`, `format`, `versionType: 'awal' | 'perubahan'`, `supersedesId?`, `status: 'draft' | 'submitted' | 'approved' | 'revoked'`, `approvedAt`, `signatoriesSnapshot[]` (nama+jabatan+nip saat pengesahan), `semesterLabel?`. Versi awal dan perubahan tersimpan terpisah ✓.
- **BudgetPlanItem** — `id`, `planId`, `parentItemId?` (pohon: kelompok → kode belanja → item), `level: 'group' | 'code' | 'item'`, `groupLabel?` ("1.5 PENGADAAN…"), `expenseCodeId?`, `categoryId?`, `description`, `volume`, `unit`, `unitPrice`, `amount`, `allocations: {tw: 1..4, amount}[]` ATAU `monthAllocations: {month: 1..12, amount}[]`, `reported: boolean` (fitur existing dipertahankan), `importSource?` (bila hasil impor).

### 3.3 Pelaksanaan (buku kas)
- **Transaction** (existing, diperluas) — field existing dipertahankan (`year, date, type, description, category, budgetId, amount, method, vendor, receiptNo, status, createdAt, createdBy, documentIds, reported`); tambahan: `streamId`, `accountId` (bank/kas), `transferKind?: 'normal' | 'bank_to_cash' | 'cash_to_bank' | 'disbursement_in'`, `pairId?` (pasangan transfer), `periodMonth?` (bulan yang dibayari untuk honor), `receiptId?`, `importSource?`.
  - BKU = view atas Transaction posted, dikelompokkan per bulan dengan baris "SALDO SEBELUMNYA"; kolom NO BUKTI menampilkan nomor kuitansi terkait (keputusan user: nomor kuitansi terhubung dengan nomor bukti transaksi BKU).
  - Transfer internal = dua Transaction ber-`pairId` (leg bank keluar + leg kas masuk); tidak memengaruhi TOTAL saldo, hanya komposisi bank/kas.
- **Receipt** (kuitansi) — `id`, `number` (string penuh), `numberSegments: {seq, schoolCode, program, component, monthRoman, year}`, `component: 'BBJ' | 'BM'`, `categoryId`, `amount`, `amountInWords` (terbilang, dibangkitkan), `date`, `settleDate?` (pelunasan), `payerName` ("Terima dari"), `providerName` + `providerOnBehalfOf?` ("a.n."), `approverSnapshot`, `status: 'draft' | 'signed' | 'settled'`, `lines: ReceiptLine[]`, `importSource?`.
- **ReceiptLine** — `id`, `receiptId`, `description`, `qty`, `unit`, `unitPrice`, `subtotal`, `transactionId?`. Satu kuitansi boleh mencakup banyak baris dan banyak transaksi (bukti: kuitansi 010 dan 029 multi-baris).
- **CashClosing** (RPK bulanan) — `id`, `year`, `month`, `streamId`, `closingDate`, `closingOfficerId`, `previousClosingDate` (rantai), `receiptsTotal`, `expensesTotal` (dari transaksi bulan itu), `bkuBalance` (= penerimaan − pengeluaran, sesuai rumus teramati), `cashBalance`, `difference`, `breakdown: {paper: {denom → count}, coins, bankBalance, activityAdvance, taxUnpaid}`, `paperTotal`, `subTotal`, `total`, `differenceExplanation?`, `signedAt`, `importSource?`.
- **CashInspection** (BAPK bulanan) — `id`, `year`, `month`, `streamId`, `inspectionDate` (hari + tanggal terpilang dibangkitkan otomatis), `inspectorId`, `inspectionDecreeId` (otomatis dari tanggal), `treasurerId`, `treasurerDecreeId` (otomatis per periode Jan–Jun/Jul–Des), `amounts: {cash, bankBalance, activityAdvance, taxUnpaid, balancePerCash, balancePerBku, difference}`, `signatureSnapshot`, `importSource?`.
- **Anomaly** (temuan validasi) — `id`, `ruleCode` (R1–R15, bagian 7), `severity: 'info' | 'warning' | 'error'`, `entityRefs: {type, id}[]`, `message`, `evidence` (nilai yang dibandingkan), `detectedAt`, `status: 'open' | 'reviewed' | 'exempted' | 'fixed'`, `resolutionNote?`, `detectedBy: 'system' | userId`. **Tidak ada jalur auto-fix.**
- **DocumentArtifact** (keluaran yang dibangkitkan) — `id`, `docType: 'rkas' | 'kuitansi' | 'bku' | 'rpk' | 'bapk' | 'lpj' | 'anomali'`, `format: 'pdf' | 'xlsx' | 'docx'`, `audience: 'internal' | 'dinas'`, `paramsSnapshot`, `generatedAt`, `generatedBy`, `fileRef?`.
- **AuditItem** (existing) — tetap; mencatat semua mutasi + tindakan tinjau-anomali + keputusan rekonsiliasi.

### 3.4 Relasi ringkas

```
SchoolIdentity 1—* Official 1—* (posisi via positions[] + verificationStatus)
SchoolIdentity 1—* Decree
FiscalYear 1—* FundingStream 1—* Account (bank, kas)
FundingStream 1—* BudgetPlan (versi awal/perubahan, supersedesId) 1—* BudgetPlanItem (pohon)
FundingStream 1—1 Reconciliation (status unresolved/resolved)
BudgetPlanItem 1—* Transaction (budgetId)          [opsional, transaksi bisa tanpa item]
FundingStream 1—* Transaction (streamId, accountId, pairId transfer)
Transaction *—1 Receipt (receiptId)  ←  Receipt 1—* ReceiptLine (transactionId?)
FiscalYear+month+stream 1—1 CashClosing (RPK)      1—1 CashInspection (BAPK)
semua entitas 1—* Anomaly (entityRefs)             1—* AuditItem
```

### 3.5 Pemetaan ke tipe existing (src/types.ts)
| Existing | Perubahan |
|---|---|
| `BudgetItem` | naik jadi `BudgetPlanItem` dalam `BudgetPlan` berversi; `component` → `categoryId` (master kategori) |
| `Transaction` | diperluas (streamId, accountId, transferKind, pairId, periodMonth, receiptId, importSource); field lama tetap |
| `Disbursement` | tetap (monitoring pencairan); `component` → kategori master |
| `DocumentItem` | tetap (arsip bukti) |
| `AuditItem` | tetap |
| `AppSettings` | + schoolCode, pejabat, akun, template nomor kuitansi |

## 4. Pilihan standar (keputusan final)

- **Kode belanja** (dropdown, master): 5.2.1.0.4.0.1 / 5.2.2.2.7.0.1 / 5.2.3.2.8.0.1 / 5.2.3.2.8.0.2 (seed dari dokumen; bisa ditambah).
- **Kategori kegiatan**: kanonik 1.1, 1.3, 1.4(≡1.7), 1.5, 1.6 + alias; tiap format RKAS memetakan ke penomorannya sendiri (official: kelompok 1.5/1.6; tw: 1.1/1.3/1.4/1.5).
- **Triwulan = triwulan kalender (DIKUNCI):** TW1=Jan–Mar, TW2=Apr–Jun, TW3=Jul–Sep, TW4=Okt–Des. Judul "SEMESTER GENAP" pada dokumen kuitansi TIDAK dipakai sebagai dasar pengelompokan; tahun anggaran = dasar periode pembukuan.
- **Pemetaan transaksi → bulan/triwulan:** `date` → bulan; triwulan = turunan. Honorarium: `periodMonth` (bulan yang dibayari) terpisah dari tanggal bayar — dasar deteksi honor bulan sama yang dobel (Oktober).
- **Nomor kuitansi kanonik (DIKUNCI — keputusan user):**

  ```
  {SEQ:000}/SMK-YPM14/BPOPP/{BBJ|BM}/{MONTH_ROMAN I..XII}/{YEAR}

  Contoh:
  001/SMK-YPM14/BPOPP/BBJ/I/2026
  002/SMK-YPM14/BPOPP/BBJ/I/2026
  003/SMK-YPM14/BPOPP/BM/I/2026
  004/SMK-YPM14/BPOPP/BBJ/II/2026
  ```

  Ketentuan: SEQ inkrement **global per tahun anggaran** (bukan per komponen/bulan); tidak boleh ada nomor lengkap berulang; nomor terbit tidak dipakai ulang; sufiks bulan romawi mengikuti **tanggal kuitansi**; BBJ dan BM tetap dibedakan; nomor terhubung dengan nomor bukti transaksi di BKU (kolom NO BUKTI). Skema lama (romawi per-seri di BKU app; TW1–4 di docx) hanya hidup di data impor sebagai `importSource.originalNumber`.
- **Pecahan uang RPK:** 100.000, 50.000, 20.000, 10.000, 5.000, 2.000, 1.000 + uang logam (baris 1.000 ikut di semua bulan, memperbaiki template yang tidak seragam).

## 5. Alur kerja end-to-end

1. **Siapkan master** (admin): identitas sekolah, officials + varian nama + periode + status verifikasi SK, SK (pemeriksaan + pengangkatan bendahara per periode), kode belanja, kategori, akun bank/kas per stream.
2. **Susun RKAS**: pilih stream + format (official/tw) → pohon kelompok/kode/item → alokasi TW/bulan → **ajukan → sahkan** (snapshot penandatangan) → versi perubahan dibuat terpisah dengan `supersedesId`.
3. **Terima dana**: catat pencairan (Tahap I, 26 Mei 2026, ref SP2D) → masuk rekening bank → opsional tarik tunai (transfer berpasangan bank→kas). Pencairan stream `legacy-52jt` TIDAK dicatat tanpa bukti (status unreconciled).
4. **Input transaksi harian**: tanggal, uraian, kategori, item RKAS (opsional), akun (bank/kas), nominal; transaksi posted langsung mengalir ke BKU.
5. **Terbitkan kuitansi**: pilih 1..n transaksi → draft (SEQ global auto, sufiks bulan dari tanggal, terbilang auto, komponen/kategori auto) → tanda tangan → lunasi (`settleDate ≥ date`, divalidasi R4). DOCX bisa diedit sebelum terbit; PDF = arsip final.
6. **BKU otomatis**: rekap per bulan (saldo sebelumnya, penerimaan/pengeluaran, saldo berjalan, saldo bank/kas/total) — tidak ada input terpisah.
7. **RPK bulanan**: saat tutup buku, sistem mengisi penerimaan/pengeluaran/saldo dari BKU; bendahara input rincian fisik (pecaahan uang, logam, saldo bank, muka, pajak) → total & selisih terhitung → tanda tangan. Rantai "tanggal penutupan yang lalu" otomatis dari bulan sebelumnya.
8. **BAPK bulanan**: narasi (hari + tanggal terpilang) dibangkitkan otomatis; SK bendahara/pemeriksaan terpilih otomatis per periode; saldo menurut BKU dari ledger; saldo menurut kas dari hitungan fisik + input → selisih → tanda tangan.
9. **Rekonsiliasi aliran**: tinjau stream `unreconciled` → bandingkan jejak RPK/BAPK vs BKU utama vs pagu RKAS Perubahan → simpulkan (`separate_fund` / `planning_ceiling` / `old_error`) → keputusan tercatat (Audit Trail).
10. **Laporan**: RKAS per semester, rekap penggunaan dana, LPJ akhir tahun; pilihan **penerima** (internal sekolah vs dinas) menentukan kop/format/tanda tangan.
11. **Validasi berjalan** setiap penyimpanan + tombol "Periksa Pembukuan" → antrean Anomali → pengguna meninjau (reviewed/exempted/fixed). Sistem tidak pernah mengubah data diam-diam.

## 6. Keluaran per dokumen (format meniru dokumen contoh)

**Format (keputusan user):**

| Dokumen | Format |
|---|---|
| RKAS | PDF + XLSX |
| Kuitansi | **PDF + DOCX** (DOCX diedit sebelum terbit; PDF = arsip final) |
| BKU | PDF + XLSX |
| RPK | PDF + XLSX |
| BAPK | PDF + XLSX |
| LPJ | PDF + XLSX |
| Daftar anomali | PDF + XLSX |

**Dua varian audience per dokumen (keputusan user):** (1) **format internal sekolah** — untuk pemeriksaan, pengarsipan, pengelolaan bendahara; (2) **format pelaporan dinas** — mengikuti struktur dan identitas dokumen resmi BPOPP (kop Dinas/Cabang, blok sah lengkap).

| Dokumen | Struktur inti | Blok tanda tangan |
|---|---|---|
| RKAS | Kop Dinas/Cabang/kode sekolah/tahun; tabel URAIAN·VOLUME·SATUAN·H.SATUAN·JUMLAH; subtotal per kelompok/kode; TOTAL; "Halaman X Dari Y" | "Telah Di Verifikasi Dan Di Sahkan Oleh": Kepala Cabang Dinas (+NIP), Kepala Sekolah, Bendahara Dana BPOPP; tempat+tanggal |
| Kuitansi | Tabel per kuitansi: NO. BKU/HAL, Komponen Pembiayaan, Jenis Kegiatan, Terima dari, Terbilang (#…#), Untuk Pembayaran (baris uraian+qty×harga=subtotal), Jumlah | 3 kolom: Setuju dibayar (Kepala) · Lunas dibayar tgl (Bendahara BPOPP) · Penyedia/Yg Menerima |
| BKU | Kop; kolom TGL TRANSAKSI·NO BUKTI·URAIAN·PENERIMAAN·PENGELUARAN·SALDO; seksi per bulan + SALDO SEBELUMNYA; footer SALDO BANK/KAS/TOTAL | "KAB. JOMBANG, [tanggal]": Kepala Sekolah · Bendahara |
| RPK | "REGISTRASI PENUTUPAN KAS"; tanggal penutupan + yang lalu; a–e; "Terdiri Dari" pecahan+logam+bank+muka+pajak → JUMLAH/TOTAL; Perbedaan + penjelasan | "Jombang, [tanggal]": BENDAHARA PENGELUARAN PEMBANTU BPOPP SMK YPM 14 SUMOBITO |
| BAPK | "BERITA ACARA PEMERIKSAAN KAS"; narasi hari+tanggal terpilang; pihak + SK; a–g (Uang Tunai…Selisih) | Pemeriksa · Bendahara Pengeluaran Pembantu |
| LPJ akhir tahun | Komposit: realisasi per kategori/kode, rekap BKU setahun, daftar kuitansi, RPK/BAPK 12 bulan | Sesuai juknis — *perlu contoh format LPJ resmi (di luar dokumen yang dilampirkan)* |

Penomoran & halaman: semua generator menyertakan nomor halaman ("Halaman X Dari Y" pola RKAS) dan memakai snapshot master data saat generate.

## 7. Mesin validasi (R1–R15) — MENANDAI, tidak memperbaiki

| Kode | Aturan | Bukti di dokumen sumber |
|---|---|---|
| R1 | Nomor kuitansi/bukti unik: SEQ global per tahun anggaran, tidak berulang, tidak dipakai ulang; cek full-string | `002/TW1/2026` Jan & Feb; `002/TW2/2026` ×3 |
| R2 | Sufiks periode vs tanggal dokumen; segmen komponen (BBJ/BM) vs field Komponen Pembiayaan; segmen nomor kosong/ganda | `006/TW1` di bagian TW2; `001/…/BM/…` komponen "1. BBJ"; `006//SMA-YPM14/` |
| R3 | Σ(baris) = Jumlah = Terbilang (parser terbilang Indonesia) | PAS: 225.000 vs 1.150.000 vs 3.150.000 |
| R4 | settleDate ≥ date kuitansi | Jul 13/Jul 28 lunas 28 Jun |
| R5 | Honor periode sama (periodMonth + kelompok guru) tidak dobel | Oktober GTT 2× di RKAS pdf |
| R6 | Sel error formula/kosong/total tak terhitung (#REF!, saldo kosong) | K119 #REF!; saldo Des BKU kosong; SALDO BANK/KAS/TOTAL kosong; BAPK Des bank kosong |
| R7 | Variasi nama satuan/orang/bulan vs master (fuzzy) | JAM/GURU↔GURU/JAM↔JAM/JAM; NOPEMBER/PEBRUARI; Mutoharoh/Mutohatoh; Selesih; Batminton |
| R8 | Realisasi kumulatif per item/kategori ≤ pagu RKAS | BANK SAMPAH 5.067.168 vs pagu 1.800.000; KOMPUTER SET 2× |
| R9 | Konsistensi lintas dokumen: BAPK.balancePerBku vs BKU akhir bulan; RPK.total vs BAPK.total; rantai tanggal RPK | BAPK Jun 23.461.000 vs BKU Jun 105.600.000; BAPK Jul ≠ RPK Jul |
| R10 | Perubahan saldo bank harus ada entri transfer/pengeluaran sepadan | Bank 17.137.588→0 Agu→Sep tanpa entri |
| R11 | Tanggal terpilang vs angka vs nama hari (kalender nyata) | "Selasa Tanggal Tiga Puluh Bulan Maret" |
| R12 | Identitas penandatangan vs master (sekolah, jabatan, nama); orang sama merangkap jabatan → info | "SMA YPM 3" vs "SMK YPM 14"; Riza vs Elok; Maskuri rangkap kepala sekolah+pemeriksa |
| R13 | SK pengangkatan bendahara harus cover tanggal dokumen | 4604…/VII/2025 (Jan–Jun) vs 4786…/VII/2026 (Jul–Des) |
| R14 | Tanggal BAPK ≥ tanggal SK pemeriksaan | BAPK Jan–Mei sebelum SK 15 Jun 2026 |
| R15 | Dedupe impor historis: transaksi ekonomi yang sama dari dua sumber impor (BKU + kuitansi) tidak boleh terhitung dua kali; semua data impor berstatus `historical_import` | (permintaan user — guard migrasi) |

Setiap temuan → `Anomaly` dengan bukti nilai apa adanya (sebelum/sesudah perbandingan), severity, dan tautan ke entitas. Pengguna dapat memilih: tandai ditinjau, beri penjelasan, atau perbaiki data (via mutasi normal + audit). Ekspor "Daftar Anomali" (PDF/XLSX) untuk arsip.

## 8. Fitur aplikasi (modul baru di SIMBOPP YPM existing)

1. **Master Data** — sekolah, officials+varian+periode+verifikasi SK, SK, kode belanja, kategori+alias, satuan+alias, bulan+alias, akun, template nomor.
2. **RKAS berversi** — pohon item, alokasi TW/bulan, status draft→approved, versi perubahan, generator dokumen.
3. **Transaksi+** — akun bank/kas, transfer berpasangan, periodMonth honor, tautan kuitansi.
4. **Kuitansi** — auto-nomor (SEQ global/tahun + romawi bulan), auto-terbilang, multi-baris, DOCX draft + PDF final, tanda tangan, pelunasan.
5. **BKU** — view otomatis per bulan + saldo bank/kas/total.
6. **RPK bulanan** — input fisik + turunan otomatis + rantai penutupan.
7. **BAPK bulanan** — narasi otomatis + SK otomatis + saldo otomatis.
8. **Laporan & LPJ** — pilih penerima (internal/dinas), periode, format.
9. **Antrian Anomali** — daftar temuan per severity/entitas/bulan; alur tinjau; ekspor PDF/XLSX.
10. **Rekonsiliasi FundingStream** — membandingkan jejak antar-aliran; kesimpulan tercatat.
11. **Impor historis** — BKU pdf, kuitansi docx, RPK/BAPK xlsx, RKAS semua versi; status `historical_import`; guard R15; validasi R1–R14 dijalankan atas hasil impor → antrean anomali.

## 9. Fase implementasi (URUTAN DISETUJUI USER 2026-12-18)

> Penekanan user: **jangan membuat generator laporan sebelum fondasi ledger dan rekonsiliasi selesai.** Setiap fase wajib lolos gerbang TypeScript + Vitest + production build. **Fungsi lama tidak boleh dihilangkan hanya karena struktur sedang direfaktor.**

- **Fase 0 — Refactor App.tsx:** modularisasi tanpa merusak fungsi yang berjalan (plan: `docs/superpowers/plans/2026-12-18-refactor-app-tsx.md`, desain disetujui).
- **Fase 1 — Master Data dan Data Model:** identitas sekolah, pejabat (+varian/periode/verifikasi), SK, akun, kategori, kode belanja, FundingStream (dua aliran + Reconciliation).
- **Fase 2 — Transaksi, Kuitansi, dan BKU:** satu transaksi menjadi sumber data seluruh pencatatan kas; nomor kuitansi kanonik; transfer berpasangan.
- **Fase 3 — RPK dan BAPK:** perhitungan otomatis, input kas fisik, saldo bank, pemeriksaan kas; rantai penutupan.
- **Fase 4 — RKAS dan Generator Dokumen:** RKAS berversi; PDF/XLSX/DOCX; template internal vs dinas. *(Setelah fondasi ledger+rekonsiliasi — Fase 1–3.)*
- **Fase 5 — Mesin Validasi:** seluruh R1–R15, antrean anomali, audit trail, ekspor.
- **Fase 6 — Migrasi Historis:** impor data 2026 (status `historical_import`, guard R15), jalankan validasi, rekonsiliasi, verifikasi hasil migrasi.

Tiap fase = commit terpisah di git, gerbang verifikasi per task — mengikuti budaya verifikasi ledger yang ada.

## 10. Rekaman Keputusan (user, 2026-12-18)

| # | Topik | Keputusan |
|---|---|---|
| 1 | Pembukuan otoritatif | **Dua aliran terpisah.** BKU Rp236.732.832 = ledger utama (BPOPP Tahap 1). Jejak Rp52.137.588 (RPK/BAPK) = aliran terpisah status `belum direkonsiliasi`. Jangan gabung saldo; jangan anggap 52,1 jt pencairan kedua tanpa bukti; sediakan fitur rekonsiliasi. Alasan: perbedaan saldo terlalu besar untuk penyesuaian otomatis. |
| 2 | Nomor kuitansi kanonik | `001/SMK-YPM14/BPOPP/BBJ/I/2026` — SEQ global per tahun anggaran; tanpa nomor berulang; tanpa pakai ulang nomor terbit; sufiks romawi bulan mengikuti tanggal kuitansi; BBJ/BM dibedakan; terhubung nomor bukti BKU. Kode sekolah `SMK-YPM14` (bukan SMA-YPM3/SMA-YPM14). |
| 3 | Pejabat & penandatangan | Kepala sekolah: **H. Maskuri, S.Ag**; Bendahara BPOPP: **Alfira Tri Emalia, S.Sos**; Pemeriksa: **H. Maskuri, S.Ag**; Riza Ari Wahyuni = historis/template lama (jangan otomatis). Semua jabatan berperiode (`validFrom`/`validTo`); dokumen terbit memakai snapshot. ⚠️ **Menunggu konfirmasi user (butir B bawah)** — provenans tabel tidak cocok dengan 7 dokumen sumber. |
| 4 | Format keluaran | RKAS/BKU/RPK/BAPK/LPJ: PDF+XLSX; Kuitansi: PDF+DOCX (DOCX diedit sebelum terbit, PDF arsip final); Daftar anomali: PDF+XLSX. Dua varian: format internal sekolah + format pelaporan dinas. |
| 5 | Impor historis | **Impor seluruh dokumen lama** (BKU pdf, kuitansi docx, 12 sheet RPK, 12 sheet BAPK, semua versi RKAS) → jalankan R1–R14 → temuan ke antrean anomali. Data impor berstatus `historical_import`; guard agar transaksi sama tidak terhitung dua kali (BKU + kuitansi). |
| 6 | Triwulan & semester | **Triwulan kalender** (TW1 Jan–Mar, TW2 Apr–Jun, TW3 Jul–Sep, TW4 Okt–Des). Judul "SEMESTER GENAP" bukan dasar pengelompokan. Tahun anggaran = dasar periode pembukuan. |
| 7 | Urutan implementasi | Fase 0–6 sesuai bagian 9; generator laporan setelah fondasi ledger+rekonsiliasi; gerbang tsc/vitest/build tiap fase; fungsi lama tidak dihilangkan saat refactor. |

### Butir yang masih menunggu konfirmasi user

- **A. Status angka Rp52.137.588** — keputusan 1 di atas sudah efektif memilih: *"Belum dapat dipastikan. Pisahkan dahulu dan lakukan rekonsiliasi."* → stream `unreconciled` + fitur rekonsiliasi. (Terkunci.)
- **B. Identitas pejabat** — tabel keputusan (keputusan 3) dicatat apa adanya, TAPI verifikasi bukti menunjukkan ketidakcocokan dengan 7 dokumen sumber:
  - "Maskuri sebagai kepala sekolah berdasarkan RKAS dan BKU" — padahal RKAS (20 Jan 2026) dan BKU (15 Des 2026) menandatangani **Nur Said, S.Pd**;
  - "Alfira Tri Emalia sebagai bendahara berdasarkan BKU, RPK, dan BAPK" — padahal ketiga dokumen itu menyebut **Elok Mutoharoh**; nama Alfira Tri Emalia **tidak muncul sama sekali** di 7 dokumen (pencarian 0 hasil).
  - Kemungkinan yang dicatat sistem: Maskuri & Alfira = pejabat aktif terbaru (berdasarkan SK di luar dokumen 2026 — menunggu verifikasi), Nur Said & Elok = pejabat historis dokumen 2026. **Mohon konfirmasi/koreksi sebelum Fase 1 (master data) dibangun.**

## 11. Batasan yang dipertahankan dari PROJECT/PRODUCT existing

- Tanpa backend baru; data tetap localStorage (mode demo) sampai Firestore sync diputuskan — model data di atas dirancang agar key-per-koleksi Firestore nanti mudah dipetakan (setiap entitas punya `id` + `schoolId` implisit).
- Bahasa Indonesia; nomenklatur BPOPP; format Rupiah tanpa desimal; input numerik diparse aman (`rupiahInput` existing + 18 test).
- Prinsip "Jujur soal batas": setiap dokumen hasil generator menyertakan catatan bila masih mode demo/belum sah.