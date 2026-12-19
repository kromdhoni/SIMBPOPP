# Fase 6 — Migrasi Historis + Rekonsiliasi: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan. Persetujuan user 2026-12-19: RPK/BAPK 12+12 DIIMPOR; kuitansi DITUNDA; transfer 26 Mei DITAMBAH sebagai pasangan. Pendekatan disetujui: skrip migrasi Node → cadangan JSON diperluas → user restore via Pengaturan → verifikasi UI.

**Goal:** Menuntaskan migrasi historis 2026: RPK (12 sheet) + BAPK (12 sheet) → `CashClosing`/`CashInspection` ber-`historical_import`; transfer internal 26 Mei → pasangan 2 leg `bank_to_cash`; lalu validasi R1–R15 atas data riil + rekonsiliasi `legacy-52jt` (keputusan user di app).

**Architecture:** Migrasi = SKRIP NODE standalone (`BPOPP SMK/migrate-fase6.cjs`, di luar `src/` — bukan kode app, tidak lewat gerbang tsc/vitest app) yang mem-parse xlsx sumber (SheetJS) + meng-merge cadangan 2026 existing → cadangan diperluas. Self-verifikasi terhadap angka design doc §2.5/§2.6. SATU perubahan kode app: R11 ditoleransi terhadap format narasi sumber (placeholder "Hari ini,") — TDD + gerbang + merge/deploy seperti fase biasa.

**Tech Stack:** Node + xlsx (SheetJS, dependency existing), React/TS (hanya R11), Vitest.

**Spec:** design doc bagian 2.5 (RPK), 2.6 (BAPK), 9 (Fase 6), 10 (keputusan #1 legacy-52jt, #5 impor historis). CATATAN-IMPOR-2026.md (impor inti yang sudah ada).

## Global Constraints

- **Impor APA ADANYA, tanpa koreksi sunyi**: nilai & narasi sumber dipertahankan verbatim (termasuk typo "Selesih", placeholder "Hari ini,", "KEPALA SMA YPM 3", BAPK Juli tanpa "a. Uang Tunai"). Anomali DITANDAI mesin validasi (R11 dsb.), bukan dibetulkan skrip.
- **Guard R15**: tidak ada double-count — transfer 26 Mei ditambahkan sebagai pasangan BARU (pairId), transaksi inti 27 yang ada TIDAK diubah/digandakan.
- **Skrip migrasi di luar `src/`** (`BPOPP SMK/`), tidak di-commit ke repo app (alat data lokal, seperti `generator-cadangan-2026.cjs` sebelumnya). Catatan hasil → `BPOPP SMK/CATATAN-IMPOR-FASE6.md`.
- **Hanya R11 yang mengubah kode app** → lewat gerbang (tsc/vitest/build) + merge `main` + auto-deploy + verifikasi live.
- Data browser in-app = environment uji; data otoritatif user = cadangan + browser user. Skrip menulis cadangan BARU (`cadangan-simbopp-2026-fase6.json`), tidak menimpa cadangan asli.

## Temuan struktur sumber (terverifikasi via inspeksi SheetJS)

- **RPK** (12 sheet "JANUARI 2026".."DESEMBER"; ~1002 baris/sheet, form ~40 baris): label di kol 0/1, nilai kol 6 (a–e) / 9 (Terdiri Dari) / 10 (JUMLAH/TOTAL). Field: Tanggal Penutupan Kas ("30 JUNI 2026"), Nama Penutup Kas, Tanggal Yang Lalu, a.Jumlah Penerimaan, b.Jumlah Pengeluaran, c.Saldo BKU, d.Saldo Kas, e."Selesih"[sic], Terdiri Dari (7 lembar per pecahan: kol4=denom, kol6=count, kol9=subtotal; JUMLAH kol10), Uang Logam, Saldo Bank, Uang Muka Kegiatan, Pajak Belum Setor, JUMLAH, TOTAL, Perbedaan, Penjelasan, sig "BENDAHARA PENGELUARAN PEMBANTU / BPOPP / ELOK MUTOHAROH".
- **BAPK** (12 sheet "JANUARI 26".."DESEMBER"; ~1004 baris): narasi "Pada hari ini Hari ini, [Hari] Tanggal [terbilang] Bulan [bln] Tahun [thn]..."; Nama/Jabatan pemeriksa (Kepala) + bendahara (Bendahara); SK pemeriksaan (400.3/.../2026 tgl 15 Juni) + SK bendahara (4604 Jan–Jun / 4786 Jul–Des); a.Uang Tunai, b.Saldo Bank, c.Uang Muka, d.Pajak, e.SALDO Menurut KAS, f.SALDO Menurut BKU, g.Selisih (nilai kol 8, prefix "Rp" kol 7). **Juli: layout geser + TANPA baris "a. Uang Tunai"** (e=f=bank saja — anomali sumber, pertahankan).
- **Transfer 26 Mei** (design doc §2.4): "Tarik Tunai" PENGELUARAN 236.732.832 (leg bank) + "Perpindahan Dana Bank" PENERIMAAN 236.732.832 (leg kas) = pasangan `bank_to_cash`.
- Angka checkpoint design doc §2.5/§2.6 (Juni): RPK a=35.000.000 b=28.676.588 c=d=6.323.412, kertas 63×100rb+1×20rb+1×2rb+1×1rb=6.323.000, logam 412, bank 17.137.588, TOTAL 23.461.000, Perbedaan 0. BAPK Juni tunai 6.323.412 bank 17.137.588 e=f=23.461.000 g=0.

## Review Focus

1. **Parser berbasis label, bukan posisi** — layout BAPK Juli geser + tanpa "a. Uang Tunai"; parser harus tetap benar per bulan — dipatok self-verifikasi semua 12+12 bulan (nilai vs checkpoint design doc + konsistensi internal e=a+b+c+d, g=e−f).
2. **Tanpa koreksi sunyi** — typo/placeholder/anomali sumber dipertahankan verbatim; skrip tidak "memperbaiki" nilai — dipatok: diff narasi/nilai sumber vs hasil impor = identik.
3. **Guard R15 (no double-count)** — transfer ditambahkan sbg pasangan baru; 27 tx inti tidak berubah; total saldo & jumlah tx tercatat — dipatok self-verifikasi (sebelum/sesudah: tx +2, total saldo sama).
4. **R11 robust** terhadap narasi sumber (placeholder "Hari ini,") — search nama hari CASH_DAYS, bukan kata pertama — dipatok test (format sumber + format bersih + hari salah).
5. **Data inti 2026 utuh** — merge tidak menghilangkan/mengubah tx/budgets/pencairan existing — dipatok self-verifikasi (count + hash sebelum/sesudah).

---

### Task 1 (kode app, TDD): R11 toleran format narasi sumber

**Files:** Modify `src/lib/validate/rules-kalender.ts` (R11); Modify `src/lib/validate/rules-lintas.test.ts` (test R11).

**Masalah:** narasi sumber = "Pada hari ini Hari ini, Selasa Tanggal..." (placeholder "Hari ini," literal). Regex R11 saat ini `/Pada hari ini (\w+),/` menangkap "Hari" → false-positive di semua BAPK impor.

**Fix:** R11 mencari nama hari `CASH_DAYS` pertama yang muncul di narasi (bukan kata pertama setelah "Pada hari ini"); bandingkan dengan hari nyata `inspectionDate`. Bila tidak ada nama hari ditemukan → lewati (tidak bisa dicek).

- [ ] **Step 1: Test GAGAL** — tambah kasus: narasi format sumber ("Pada hari ini Hari ini, Selasa Tanggal Tiga Puluh Bulan Juni...") utk inspectionDate 2026-06-30 (=Selasa) → 0 temuan; narasi "…Hari ini, Senin Tanggal…" utk 2026-06-30 → 1 warning (Senin≠Selasa); format bersih tetap lolos.
- [ ] **Step 2: Implementasi** R11 (search CASH_DAYS).
- [ ] **Step 3: GATE hijau** + commit `fix(fase5): R11 cari nama hari di narasi (robust placeholder "Hari ini," format sumber)`.

---

### Task 2 (data): Skrip migrasi `migrate-fase6.cjs` + jalankan + self-verifikasi

**Files:** Create `C:\Users\kromdhoni\Documents\BPOPP SMK\migrate-fase6.cjs`; Output `C:\Users\kromdhoni\Documents\BPOPP SMK\cadangan-simbopp-2026-fase6.json`.

**Logika skrip:**
1. Baca `cadangan-simbopp-2026.json` (data inti 2026 existing) → `data`.
2. **RPK**: tiap sheet → cari baris ber-label → `CashClosing` {year:2026, month, streamId:'main', closingDate (parse "30 JUNI 2026"→ISO), closingOfficer, previousClosingDate (parse), receiptsTotal (a), expensesTotal (b), bkuBalance (c), cashBalance (d), paper[] (7 pecahan: denom/count/subtotal), coins, bankBalance, activityAdvance, taxUnpaid, paperTotal, subTotal, total, difference (e/Perbedaan), differenceExplanation, status:'draft', importSource:'historical_import'}.
3. **BAPK**: tiap sheet → `CashInspection` {year, month, streamId:'main', inspectionDate (dari narasi/tanggal sheet), inspector, treasurer, cash (a; Juli=0/tak ada→0), bankBalance (b), activityAdvance (c), taxUnpaid (d), balancePerCash (e), balancePerBku (f), difference (g), narrative (VERBATIM), signatureSnapshot {inspector, treasurer}, status:'draft', importSource:'historical_import'}.
4. **Transfer 26 Mei**: tambah 2 tx ke `data.transactions`: leg bank {type:'expense', amount:236732832, method:'Transfer', accountId:<akun bank main>, transferKind:'bank_to_cash', pairId:<uid>, category:'Transfer Internal', date:'2026-05-26', description:'Tarik Tunai', importSource:'historical_import'} + leg kas {type:'income', amount:236732832, accountId:<akun kas main>, transferKind:'bank_to_cash', pairId:<sama>, description:'Perpindahan Dana Bank', ...}. accountId dari masters? — cadangan tidak memuat masters; pakai akun main dari cadangan bila ada, else '' (komposisi dihitung buildBku via accountTypeFor fallback method 'Transfer'→bank / leg kas→... ) — **keputusan: set accountId eksplisit 'bank-main'/'cash-main'? TIDAK** — id akun ada di masters (localStorage terpisah). Solusi: biarkan accountId undefined; accountTypeFor fallback: leg bank method 'Transfer'→bank ✓; leg kas harus 'cash' → set method 'Tunai' utk leg kas? TIDAK faithful. **Keputusan final: skrip juga emits pasangan akun ke `data` tidak mungkin (masters key terpisah).** Maka: leg bank `method:'Transfer'` (→bank fallback), leg kas `method:'Tunai'` (→cash fallback) + `transferKind:'bank_to_cash'` + pairId sama + description aslinya. Komposisi bank/kas benar via fallback; total neto 0. *Dicatat di CATATAN sebagai keputusan fallback (akun masters di luar cadangan).*
5. Merge: `data.closings`, `data.inspections`, `data.transactions` (+2 leg), `data.audit` (+1 entri IMPORT Fase 6 provenans). Collections lain apa adanya.
6. **Self-verifikasi** (cetak + gagal bila meleset):
   - RPK Juni: a=35000000, b=28676588, c=6323412, d=6323412, paperTotal=6323000, coins=412, bank=17137588, total=23461000, difference=0.
   - BAPK Juni: cash=6323412, bank=17137588, e=23461000, f=23461000, g=0.
   - Semua 12 RPK + 12 BAPK terurai (month 1..12), closingDate/inspectionDate valid ISO.
   - BAPK Juli: cash=0 (tanpa baris a), e=f=17137588 (anomali sumber dipertahankan).
   - Transfer: tx_count_after = tx_count_before + 2; total saldo (opening+income−expense posted) SAMA sebelum/sesudah; 1 pairId dengan 2 leg.
   - Data inti utuh: budgets 24, tx inti 27 (sebelum), pencairan 1 — tidak berubah.
7. Tulis `cadangan-simbopp-2026-fase6.json` (format sama dg cadangan: {aplikasi, versi, dieksporPada, pengaturan, data}).

- [ ] **Step 1: Tulis skrip** (label-based parser RPK/BAPK + transfer + merge + self-verify).
- [ ] **Step 2: Jalankan** → baca output self-verifikasi. Expected: semua checkpoint LULUS (gagal bila meleset).
- [ ] **Step 3: Spot-check** 2–3 bulan lain (Sep, Des) vs nilai design doc §2.5/§2.6 + konsistensi e=a+b+c+d.
- [ ] **Step 4: Commit catatan** (CATATAN-IMPOR-FASE6.md di BPOPP SMK; skrip tidak di-commit ke repo app).

---

### Task 3 (deliverable): Panduan restore + validasi + rekonsiliasi + merge/deploy R11

**Files:** Create `C:\Users\kromdhoni\Documents\BPOPP SMK\CATATAN-IMPOR-FASE6.md`.

**Konten panduan (untuk user):**
1. **Restore**: Pengaturan → pulihkan `cadangan-simbopp-2026-fase6.json` (data inti + RPK/BAPK/transfer). Masters TIDAK tersentuh (key terpisah).
2. **Verifikasi UI**: Dashboard (total saldo tetap 0; komposisi), BKU (footer bank/kas/total; seksi bulan), RPK & BAPK (12+12 dokumen; Juli anomali tampak), RKAS (24 item).
3. **Periksa Pembukuan** (halaman Anomali): jalankan R1–R15 → temuan riil (R8 BANK SAMPAH/KOMPUTER SET; R9 BAPK-vs-BKU; R11 hari narasi; R12 rangkap; R13/R14 SK). Tinjau per temuan.
4. **Rekonsiliasi `legacy-52jt`** (Master Data → Rekonsiliasi): bandingkan jejak RPK/BAPK (aliran legacy, bank 17.137.588 / TOTAL 23.461.000 Juni) vs BKU utama (236.732.832) vs pagu RKAS Perubahan → simpulkan (dana terpisah / pagu perencanaan / kesalahan lama) + catatan → tercatat audit. **Keputusan user — skrip tidak menyimpulkan.**
5. **Kuitansi**: ditunda (substance sudah di 27 tx); dokumen per-resi bisa menyusul bila perlu.

**Merge/deploy (hanya R11):** branch → merge `main` → push → CI → verifikasi live (bundle baru + marker R11 + 0 console error).

- [ ] **Step 1: Tulis CATATAN-IMPOR-FASE6.md** (keputusan impor + anomali dipertahankan + panduan di atas).
- [ ] **Step 2: GATE + merge + push + CI + live-verify** (R11).
- [ ] **Step 3: Laporan akhir** — ringkasan Fase 6, jumlah RPK/BAPK terimpor, temuan validasi yang diharapkan, langkah rekonsiliasi user.

---

## Setelah task 3

- Catat hasil di ledger (`.superpowers/sdd/2026-12-19-bpopp-fase6-migrasi-historis/progress.md`).
- **SELURUH Fase 0–6 selesai** — modul BPOPP lengkap sesuai design doc.
- Opsional lanjutan (bukan blocker): impor kuitansi ~100 (docx) bila user minta dokumen per-resi; LPJ (menunggu format resmi); fitur lupa sandi / kebijakan register.