# Fase 5 — Mesin Validasi (R1–R15) + Antrean Anomali: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mesin validasi R1–R15 yang MENANDAI (tidak pernah memperbaiki data): tombol "Periksa Pembukuan" menjalankan seluruh aturan atas data+master saat itu, temuan masuk antrean `Anomaly` (severity/entityRefs/message/evidence/status), pengguna meninjau (reviewed/exempted/fixed + catatan), dan antrean dapat diekspor PDF/XLSX (renderer Fase 4b).

**Architecture:** Aturan = fungsi murni `src/lib/validate/rules-*.ts` (`(ctx: ValidateCtx) => Finding[]`) diuji TDD dengan fixture; orkestrator `runValidation(ctx)` menggabungkan + dedup key stabil; UI halaman **Anomali** (filter severity/status/aturan, alur tinjau, ekspor) consuming hasil run. Data user tidak pernah diubah mesin — hanya `anomalies` (+ audit) yang ditulis.

**Tech Stack:** React 19 + Vite 6 + TypeScript strict, Vitest, jspdf/xlsx via `src/lib/docs/render.ts` (Fase 4b), localStorage.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` — bagian 7 (R1–R15 + bukti dokumen sumber), 3.3 (Anomaly), 8.9 (antrean anomali), 5.11 (alur validasi), 9 (Fase 5), 10.

**Prasyarat:** Fase 4b selesai (ekspor anomali memakai `render.ts`).

## Global Constraints

- Gerbang tiap task: `npx tsc -b --pretty false && npx vitest run && npm run build` — semua hijau (`gate.sh` workspace SDD, via `cmd /c`).
- **TANPA AUTO-FIX** (prinsip user): mesin hanya MENANDAI. Status `fixed` = pengguna memperbaiki data lewat mutasi NORMAL (audit) lalu menandai; mesin tidak pernah menulis ulang data transaksi/kuitansi/dokumen.
- **Deterministik**: run yang sama atas data yang sama → temuan yang sama (dedup key stabil: `ruleCode + entityRefs(sorted).id + message`).
- **Tidak ada dependensi baru.**
- Fungsi lama tidak dihilangkan/diubah.
- Rupiah tanpa desimal; UI Indonesia; nomenklatur BPOPP; `noUnusedLocals` aktif.
- Data browser lama tetap termuat (backfill `{...demo, ...parsed}`).
- Dev server smoke: `Start-Process cmd.exe '/c npx vite --port 5199 --strictPort' -WindowStyle Hidden`; origin `localhost:5199`.

## Keputusan desain yang mengikat task (turunan spec + celah yang ditutup)

1. **Tipe `Anomaly`** (§3.3): `{ id: string; ruleCode: 'R1'|...|'R15'; severity: 'info'|'warning'|'error'; entityRefs: { type: string; id: string }[]; message: string; evidence: string; detectedAt: string; status: 'open'|'reviewed'|'exempted'|'fixed'; resolutionNote?: string; detectedBy: 'system'|string }`. `AppData += anomalies: Anomaly[]` (backfill `[]`).
2. **`Finding`** (hasil aturan murni): `{ ruleCode; severity; entityRefs; message; evidence }` — tanpa id/detectedAt (diisi orkestrator). **Dedup key**: `${ruleCode}|${entityRefs.map(e=>e.type+':'+e.id).sort().join(',')}|${message}`. Run baru: temuan dengan key sama yang masih `open/reviewed` → update `detectedAt/evidence` (TIDAK duplikat); temuan lama yang tidak muncul lagi → status tetap (riwayat), diberi `resolutionNote` otomatis? TIDAK — tidak ada auto-ubah; temuan lama dibiarkan apa adanya (user yang tinjau). Decision: run hanya MENAMBAH/UPDATE temuan aktif, tidak menghapus/menutup yang lama.
3. **`ValidateCtx`**: `{ data: AppData; masters: Masters; year: number; bku: BkuView }` — `bku` dihitung sekali per run (`buildBku` stream main) untuk R8/R9/R10.
4. **Severity per aturan** (keputusan plan — dikonfirmasi saat handoff):
   - `error`: **R1** (nomor berulang/dipakai ulang), **R3** (Σ baris ≠ Jumlah ≠ Terbilang), **R8** (realisasi > pagu), **R15** (duplikasi impor terhitung ganda).
   - `warning`: **R2, R4, R5, R6, R9, R10, R11, R13, R14**.
   - `info`: **R7** (varian ejaan kategori vs master), **R12** (rangkap jabatan = info; nama penand tangan tak dikenal = warning).
5. **Definisi operasional per aturan** (fixture mengunci; data 2026 harus menghasilkan temuan NYATA untuk R8 — BANK SAMPAH 3×, KOMPUTER SET 2×):
   - **R1**: nomor kuitansi (full string) unik per tahun; `numberSegments.seq` tidak boleh < counter `lastSeq` tahun itu (indikasi nomor dipakai ulang) → error.
   - **R2**: `numberSegments.monthRoman` === `monthRoman(receipt.date)`; `receipt.component` === `numberSegments.component`; segmen nomor impor kosong/ganda (parse `receipt.number` → segmen '') → warning.
   - **R3**: `Σ lines.subtotal === amount` DAN `amountInWords === rupiahTerbilang(amount)` (round-trip; parser terbilang Indonesia `parseTerbilang` diuji round-trip) → error bila meleset.
   - **R4**: `settleDate < date` → warning.
   - **R5**: transaksi dengan `periodMonth` sama + `vendor` sama + tahun sama > 1 → warning (honor dobel).
   - **R6**: nominal NaN/negatif/0 pada posted tx; `saldoAwal/saldoAkhir` NaN di BkuView; closing/inspection dengan `total`/`balancePerCash` NaN → warning (celah data).
   - **R7**: `tx.category` cocok dengan ALIAS (bukan kanonik) master kategori → info "pakai varian ejaan".
   - **R8**: per item plan (level item): Σ realisasi tx (`budgetId = item.id`, posted, tahun sama) > `item.amount` → error; per kategori master: Σ realisasi tx yang kategorinya cocok kategori itu > Σ amount item sekategori → error.
   - **R9**: BAPK `balancePerBku` ≠ `BkuView` saldoAkhir bulan itu (stream main) → warning; RPK `total` ≠ BAPK `balancePerCash` bulan sama → warning; rantai RPK: `previousClosingDate` ≠ closingDate penutupan bulan sebelumnya yang ADA → warning.
   - **R10**: delta saldo bank antar bulan berurutan (helper `balanceAtMonthEnd` dengan filter tipe akun — parameter aditif `type?: 'bank'|'cash'`) ≠ 0 TANPA tx transfer/pengeluaran ber-akun bank di bulan itu → warning.
   - **R11**: hari pada narasi BAPK ≠ kalender nyata `inspectionDate` (reparse) → warning.
   - **R12**: nama penand tangan (snapshot plan, approverSnapshot kuitansi, closingOfficer RPK, inspector/treasurer BAPK) tidak ada di officials (canonical+variants, case-insensitive) → warning; orang sama di peran kepala_sekolah+pemeriksa → info.
   - **R13**: dokumen bertanggal (plan approved, kuitansi signed/settled, BAPK) tanpa SK bendahara yang cover tanggalnya (`pickDecrees`) → warning.
   - **R14**: BAPK `inspectionDate` < tanggal SK pemeriksaan (`pickDecrees().inspection.date`) → warning.
   - **R15**: tx dengan `importSource`: duplikat ekonomi (tanggal+amount+description sama dari dua sumber) → error; `importSource` bukan `'historical_import'`/`'migration'`/nilai dikenal → warning. Tanpa data impor → 0 temuan.
6. **UI halaman `Anomali`** (nav `AlertTriangle`, setelah RPK & BAPK; bottomNav tidak berubah): tombol **Periksa Pembukuan** (canEdit) → `runValidation` → simpan/update + audit `RUN_VALIDATION`; tabel antrean: Kode · Severity (pill: error=red, warning=orange, info=netral) · Pesan · Bukti · Entitas · Status (pill) · Terdeteksi · Aksi (Tinjau / Kecualikan / Perbaiki-sudah); filter: severity, status, aturan, pencarian pesan. Ekspor **PDF/XLSX** (DocBody `docType 'anomali'` + renderer 4b + artifact). Tinjau: `reviewed` (catatan opsional), `exempted` (catatan WAJIB), `fixed` (catatan WAJIB — pengingat user memperbaiki data lewat mutasi normal). Semua aksi tinjau → audit `UPDATE/anomaly`.
7. **`parseTerbilang(s: string): number`** (parser kebalikan `numberToWords`) di `src/lib/validate/terbilang.ts` — round-trip diuji (Task 1). Dipakai R3.
8. **Helper aditif**: `balanceAtMonthEnd` diberi opsi `type?: 'bank'|'cash'` (filter akun berdasarkan tipe; default semua tipe — perilaku lama identik) untuk R10. Tidak mengubah signature lama secara destruktif.

## Review Focus

1. **R8 menemukan anomali NYATA data 2026** (BANK SAMPAH 3× vs pagu, KOMPUTER SET 2×) tanpa crash pada data bersih — fixture 2026-like (Task 2) + smoke.
2. **Run kedua tidak menduplikasi temuan** (dedup key stabil; temuan lama tidak dihapus) — dipatok test orkestrator (Task 1).
3. **Tanpa auto-fix**: semua aksi UI hanya mengubah status/catatan anomaly; data transaksi/kuitansi tidak tersentuh — dipatok test orkestrator + smoke (bandingkan hash data sebelum/sesudah tinjau).
4. **parseTerbilang round-trip** pada nilai besar (236.732.832) + kasus salah (bukan terbilang → NaN/0 aman) — dipatok test (Task 1).
5. **Aturan tanpa data** (tanpa kuitansi/impor/BAPK) → 0 temuan, tidak melempar — dipatok test per grup aturan (Task 1–3).

---

### Task 1: Tipe Anomaly + backfill + `validate/terbilang.ts` + orkestrator + R1/R3/R4 — TDD

**Files:**
- Modify: `src/types.ts` (`Anomaly`; `AppData` += `anomalies`)
- Modify: `src/lib/store.ts` (`demo` += `anomalies: []`)
- Create: `src/lib/validate/terbilang.ts`, `src/lib/validate/finding.ts` (Finding + dedupKey + runValidation skeleton), `src/lib/validate/rules-kuitansi.ts` (R1/R3/R4)
- Test: `src/lib/validate/terbilang.test.ts`, `src/lib/validate/run.test.ts`, `src/lib/store.test.ts` (+1)

**Interfaces:**
- Produces (Task 2–4): `Finding`, `dedupKey(f)`, `runValidation(ctx: ValidateCtx): Finding[]` (Task 1 skeleton; Task 2–3 menambah aturan ke registri `ALL_RULES` — orkestrator tidak berubah), `ValidateCtx`, `parseTerbilang(s): number`, `rupiahTerbilang` (existing receipts.ts). Sinkronisasi findings→AppData.anomalies (dedup) dilakukan di App.runPemeriksaan (Task 4), bukan di orkestrator murni.

**Aturan test kunci (fixture kecil, angka eksplisit):**
- `parseTerbilang`: round-trip `rupiahTerbilang(236732832)` → 236732832; `parseTerbilang('nol')` → 0; input bukan terbilang → 0 (aman).
- R1: dua kuitansi seq sama tahun sama → 1 error; counter lastSeq > max seq → error; data bersih → 0.
- R3: Σ baris ≠ amount → error; amountInWords ≠ terbilang → error; cocok → 0.
- R4: settleDate < date → warning; ≥ → 0.
- Orkestrator: run 2× → findings dedup (jumlah sama); temuan open lama tidak dihapus run kedua.

- [ ] **Step 1: Test GAGAL** → **Step 2: Implementasi** (tipe + store + terbilang + finding + runValidation + rules-kuitansi) → **Step 3: HIJAU** (`npx vitest run` semua).
- [ ] **Step 4: GATE + commit**: `git commit -m "feat(fase5): tipe Anomaly + parseTerbilang + orkestrator runValidation + R1/R3/R4 + test"`

---

### Task 2: R2/R5/R6/R7/R8 — TDD

**Files:** Create `src/lib/validate/rules-ledger.ts` (R2/R5/R6/R7/R8); Modify registri `ALL_RULES`; Test `src/lib/validate/rules-ledger.test.ts`.

**Aturan test kunci:**
- R2: monthRoman ≠ tanggal → warning; component ≠ segmen → warning; nomor impor segmen kosong → warning.
- R5: 2 tx periodMonth 10 + vendor sama + tahun sama → 1 warning; berbeda vendor → 0.
- R6: tx posted amount NaN → warning; BkuView saldo NaN → warning.
- R7: category = alias master ('1.7 ...') → info; category kanonik → 0.
- R8 (**fixture 2026-like**): item pagu 1.800.000, realisasi 3.267.168 (BANK SAMPAH 3 tx) → error; item KOMPUTER SET pagu 7.532.832 realisasi 15.064.664 (2×) → error; realisasi ≤ pagu → 0.
- Tanpa data → 0 temuan per aturan.

- [ ] **Step 1: Test GAGAL** → **Step 2: Implementasi + registri** → **Step 3: HIJAU** → **Step 4: GATE + commit**: `git commit -m "feat(fase5): R2/R5/R6/R7/R8 (termasuk R8 realisasi>pagu fixture 2026) + test"`

---

### Task 3: R9/R10/R11/R12/R13/R14/R15 — TDD

**Files:** Create `src/lib/validate/rules-lintas.ts` (R9/R10/R12/R13/R14), `src/lib/validate/rules-kalender.ts` (R11), `src/lib/validate/rules-impor.ts` (R15); Modify registri; Modify `src/lib/ledger.ts` (`balanceAtMonthEnd` += opsi `type?: 'bank'|'cash'` — aditif); Test per file.

**Aturan test kunci:**
- R9: BAPK balancePerBku ≠ saldoAkhir BkuView bulan itu → warning; RPK total ≠ BAPK balancePerCash → warning; rantai previousClosingDate salah → warning.
- R10: delta bank Agu→Sep ≠ 0 tanpa entri bank → warning (fixture ledger.ts existing: bank 17.137.588→0); dengan entri transfer sepadan → 0.
- R11: narasi BAPK hari ≠ kalender → warning; narasi benar → 0.
- R12: penand tangan 'SMA YPM 3' (tak dikenal) → warning; Maskuri rangkap kepala+pemeriksa → info.
- R13: kuitansi signed Jul 2026 tanpa SK cover (fixture SK Jan–Jun/Jul–Des) → warning; SK cover → 0.
- R14: BAPK Feb 2026 < SK pemeriksaan 15 Jun 2026 → warning; BAPK Agu → 0.
- R15: 2 tx impor sama (tanggal+amount+description) dari dua sumber → error; importSource tak dikenal → warning; tanpa impor → 0.
- `balanceAtMonthEnd` opsi `type`: test aditif (perilaku lama identik tanpa opsi).

- [ ] **Step 1: Test GAGAL** → **Step 2: Implementasi + registri + helper aditif** → **Step 3: HIJAU** → **Step 4: GATE + commit**: `git commit -m "feat(fase5): R9–R15 (lintas dokumen, kalender, master, SK, impor) + balanceAtMonthEnd opsional + test"`

---

### Task 4: Halaman Anomali + alur tinjau + Periksa Pembukuan + ekspor — UI

**Files:**
- Create: `src/pages/AnomaliPage.tsx`
- Modify: `src/types.ts` (`Page` += `'Anomali'`), `src/components/nav.tsx` (entri `AlertTriangle` setelah RPK & BAPK), `src/App.tsx` (`runPemeriksaan()` = runValidation → sinkronkan anomalies (dedup key) → audit `RUN_VALIDATION`; `reviewAnomaly(id, status, note)` → audit `UPDATE/anomaly`; `exportAnomali(format)` → DocBody 'anomali' + renderer 4b + artifact+audit), `src/lib/docs/build-anomali.ts` (DocBody antrean: Kode/Severity/Pesan/Bukti/Status/Tanggal) + test kecil

**Interfaces:**
- Consumes: `runValidation` + `ALL_RULES` (Task 1–3); `renderDocPdf/renderDocXlsx` (4b); `DocumentArtifact` (4b); `mutate` audit.
- Produces: tidak ada konsumen baru (Fase 6 memakai antrean).

**Aturan UI (binding):**
- Toolbar: **Periksa Pembukuan** (canEdit) → run → toast "N temuan (E error / W warning / I info)"; toggle audience tidak relevan di sini (ekspor anomali = tunggal).
- Tabel: filter severity (semua/error/warning/info), status (open/reviewed/exempted/fixed), aturan (R1..R15), search pesan. Baris: kode, pill severity, pesan, evidence (mono kecil), entityRefs (type:id), pill status, detectedAt, aksi: **Tinjau** (→reviewed; catatan opsional), **Kecualikan** (→exempted; catatan WAJIB — alert bila kosong), **Sudah diperbaiki** (→fixed; catatan WAJIB + hint "perbaiki data lewat mutasi normal agar tercatat audit").
- Ekspor PDF + XLSX (semua temuan filter aktif) → artifact docType 'anomali' + audit.
- Run Validation TIDAK mengubah data lain (hanya anomalies + audit) — smoke membandingkan hash key data sebelum/sesudah run+tinjau.

- [ ] **Step 1: Implementasi** (+ test kecil build-anomali).
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (data 2026 nyata):
  - (a) Periksa Pembukuan → temuan R8 muncul (BANK SAMPAH/KOMPUTER SET) + severity benar; toast jumlah.
  - (b) Run kedua → jumlah temuan stabil (tidak dobel).
  - (c) Tinjau/Kecualikan/Sudah diperbaiki → status+catatan berubah; audit tercatat; DATA LAIN tidak berubah (hash).
  - (d) Ekspor PDF/XLSX → terunduh; artifact+audit.
  - (e) 0 console error. (Data anomalies BIAR ADA setelah smoke — ini data nyata yang memang perlu ditinjau user; JANGAN dipulihkan.)
- [ ] **Step 4: Commit**: `git commit -m "feat(fase5): halaman Anomali — antrean, filter, alur tinjau, Periksa Pembukuan, ekspor PDF/XLSX + audit"`

---

### Task 5: Dokumentasi + merge + push + verifikasi CI/live

**Files:** Modify `PRODUCT.md` (capabilities: mesin validasi R1–R15 + antrean anomali + tinjau + ekspor; halaman 13 → **14**), `README.md` (struktur += `lib/validate/`, `pages/AnomaliPage.tsx`, `lib/docs/build-anomali.ts`).

- [ ] **Step 1: Update dokumen + commit**: `git commit -m "docs(fase5): 14 halaman + mesin validasi R1–R15 di PRODUCT/README"`
- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — skill `finishing-a-development-branch`: merge ke `main` lokal, push → auto-deploy.
- [ ] **Step 4: Verifikasi live** — bundle hash baru (beda dari bundle 4b); marker (`Periksa Pembukuan`, `R1`..`R15` string, `Anomali`); 0 console error; CI `success`.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan Fase 5, jumlah temuan pada data 2026 (dari smoke), langkah berikutnya: **Fase 6 migrasi historis** (impor BKU pdf/kuitansi docx/RPK-BAPK xlsx/RKAS semua versi, status historical_import, guard R15, rekonsiliasi legacy-52jt).

---

## Setelah task 5

- Catat hasil di ledger (`.superpowers/sdd/2026-12-19-bpopp-fase5-mesin-validasi/progress.md`).
- **Fase 6 (plan berikutnya)**: migrasi historis + rekonsiliasi + verifikasi hasil migrasi (design doc bagian 9).
- Keputusan produk yang MASIH menunggu user (tidak blocker): filter periode Laporan; lupa sandi; kebijakan register.