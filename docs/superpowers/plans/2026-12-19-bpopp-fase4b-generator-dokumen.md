# Fase 4b — Generator Dokumen (RKAS/Kuitansi/BKU/RPK/BAPK): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap dokumen BPOPP dapat digenerate PDF (+XLSX; kuitansi +DOCX) dalam dua varian audience (internal sekolah vs pelaporan dinas), memakai snapshot master data saat generate, nomor halaman "Halaman X dari Y", dan pencatatan `DocumentArtifact` + audit per generate.

**Architecture:** Builder murni (`src/lib/docs/build-*.ts`) menghasilkan `DocBody` (kop, judul, tabel, footer, blok tanda tangan) per dokumen — diuji TDD dengan angka fixture; renderer tipis (`src/lib/docs/render.ts`) mengubah DocBody → PDF (jspdf+autotable, pola `exports.ts` existing), XLSX (SheetJS aoa), atau DOCX (package `docx`, lazy-load, hanya kuitansi). Fungsi ekspor lama (`exportPdf/exportXlsx/exportCsv`) TIDAK diubah — halaman legacy tetap memakainya.

**Tech Stack:** React 19 + Vite 6 + TypeScript strict, Vitest, jspdf + jspdf-autotable + xlsx (existing), **`docx` (BARU, lazy-load, keputusan #1 di bawah — butuh konfirmasi user)**, localStorage.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` — bagian 6 (struktur per dokumen + audience + halaman), 3.3 (DocumentArtifact), 8.2/8.4/8.5/8.6/8.7, 9 (Fase 4), 10 (keputusan #4 format keluaran).

## Global Constraints

- Gerbang tiap task: `npx tsc -b --pretty false && npx vitest run && npm run build` — semua hijau (`gate.sh` workspace SDD, via `cmd /c`).
- **Dependensi BARU hanya `docx`** (lazy-load saat tombol DOCX kuitansi diklik — pola dinamis jspdf/xlsx existing; bundle utama tidak membengkak). PRODUCT.md "tanpa dependensi berat" di-override oleh keputusan user #4 design doc (Kuitansi PDF+DOCX) — dikonfirmasi saat handoff plan ini.
- **Fungsi lama tidak dihilangkan/diubah**: `exportPdf/exportXlsx/exportCsv/buildBkuRows` tetap; generator baru = modul terpisah.
- **Snapshot master data saat generate** (§6): kop + nama penand tangan diambil dari data saat tombol diklik, bukan hitung ulang saat render.
- **Tanpa auto-koreksi**: generator tidak memperbaiki data; dokumen mencerminkan data apa adanya (termasuk selisih/anomali — tinjauannya ranah Fase 5).
- LPJ **di luar scope 4b** (§6: menunggu contoh format LPJ resmi). Ekspor daftar anomali = Fase 5 (renderer 4b dipakai ulang di sana).
- Nomor halaman "Halaman X dari Y" di SEMUA generator (§6).
- Rupiah tanpa desimal; UI Indonesia; nomenklatur BPOPP; `noUnusedLocals` aktif.
- Dev server smoke: `Start-Process cmd.exe '/c npx vite --port 5199 --strictPort' -WindowStyle Hidden`; origin `localhost:5199`.

## Keputusan desain yang mengikat task (turunan spec + celah yang ditutup)

1. **Dependensi `docx` (npm, versi stabil terbaru)** — hanya untuk kuitansi DOCX (draft yang bisa diedit sebelum terbit; PDF = arsip final, keputusan #4). Lazy `await import('docx')` + `Packer.toBlob` → download. **Butuh konfirmasi user** (dependensi baru).
2. **`DocumentArtifact`** (§3.3): `AppData += artifacts: DocumentArtifact[]`; tipe `{ id: string; docType: 'rkas'|'kuitansi'|'bku'|'rpk'|'bapk'|'anomali'; format: 'pdf'|'xlsx'|'docx'; audience: 'internal'|'dinas'; paramsSnapshot: string; generatedAt: string; generatedBy: string }` (`fileRef?` opsional — tidak dipakai, tanpa server). Setiap generate: 1 artifact + 1 audit (`GENERATE/<docType>`). Backfill `[]`.
3. **Bentuk data bersama `DocBody`** (`src/lib/docs/types.ts`):
   ```ts
   export type Audience = 'internal' | 'dinas'
   export type DocSigColumn = { role: string; name?: string; nip?: string; space?: number }
   export type DocSigBlock = { place: string; dateLabel: string; lead?: string; columns: DocSigColumn[] }
   export type DocBody = {
     kop: string[][]            // baris kop (sel per baris; '' = sel kosong)
     title: string              // judul dokumen (kapital)
     subtitle?: string
     headers: string[]
     rows: (string | number)[][]
     footer?: string[][]        // baris footer (mis. SALDO BANK/KAS/TOTAL)
     sig: DocSigBlock
     note?: string              // catatan provenans (mis. snapshot kosong)
   }
   ```
4. **Kop per audience** (§6): `internal` = nama sekolah + unit kerja + kota (format internal/pengarsipan); `dinas` = authority + office + schoolName + schoolCode (kop resmi dinas, untuk pelaporan). Builder `docKop(school, audience)` — pure.
5. **Blok tanda tangan per dokumen** (§6):
   - RKAS: lead "Telah Di Verifikasi Dan Di Sahkan Oleh:", kolom Kepala Cabang Dinas (+NIP) · Kepala Sekolah · Bendahara Dana BPOPP; place+tanggal.
   - Kuitansi: 3 kolom — Setuju dibayar (Kepala) · Lunas dibayar tgl (Bendahara BPOPP) · Penyedia/Yg Menerima.
   - BKU: "KAB. JOMBANG, [tanggal]": Kepala Sekolah · Bendahara.
   - RPK: "Jombang, [tanggal]": BENDAHARA PENGELUARAN PEMBANTU BPOPP SMK YPM 14 SUMOBITO.
   - BAPK: Pemeriksa · Bendahara Pengeluaran Pembantu.
6. **Snapshot penand tangan**: RKAS pakai `plan.signatoriesSnapshot` bila ada; **plan migrasi (snapshot kosong) → nama kosong + garis tanda tangan + note provenans** (TIDAK mengarang nama — konsisten keputusan 4a). Kuitansi pakai `approverSnapshot` (saat signed) atau nama dari masters saat generate (draft) dengan note. RPK/BAPK pakai nama tersimpan di dokumen.
7. **Renderer** (`src/lib/docs/render.ts`):
   - `renderDocPdf(body: DocBody, fileName: string)`: jspdf portrait A4 (dokumen resmi), kop di atas (rapi, rata tengah untuk dinas), judul, autotable grid (theme existing), footer rows, blok tanda tangan (kolom berdampingan), "Halaman X dari Y" kanan-bawah (§6).
   - `renderDocXlsx(body, fileName)`: SheetJS aoa — baris kop, judul, header, rows, footer, blok tanda tangan.
   - `renderKuitansiDocx(body, fileName)`: package `docx` — tabel form kuitansi (draft editable).
   - Ketiganya async + dynamic import.
8. **UI per halaman**: toggle audience (2 tombol ghost: "Internal" / "Dinas" — state lokal halaman, default internal) + tombol unduh per format tersedia (RKAS/BKU/RPK/BAPK: PDF+XLSX; Kuitansi: PDF+DOCX). Generate → builder → renderer → artifact+audit.
9. **Struktur baris RKAS** (from `buildTree`): baris group = `[groupLabel, '', '', '', subtotalGroup]`; baris item = `['  '+description, volume, unit, unitPrice, amount]`; baris TOTAL = `['TOTAL', '', '', '', planTotal]`. Header: `['URAIAN','VOLUME','SATUAN','H.SATUAN','JUMLAH']`.
10. **Struktur baris BKU** (from `buildBku`): per bulan: baris seksi `['BULAN '+canonical.toUpperCase(), '', '', '', '', '']`, baris `['', 'SALDO SEBELUMNYA', '', '', '', saldoAwal]`, baris tx `[date, noBukti, uraian, penerimaan, pengeluaran, saldo]`, baris `['SALDO '+canonical, '', '', income, expense, saldoAkhir]`; footer `[['SALDO BANK', bankBalance], ['SALDO KAS', cashBalance], ['SALDO TOTAL', totalBalance]]`.
11. **Struktur RPK** (§2.5): a–e sebagai baris label/nilai; "Terdiri Dari": per pecahan `[denom, count, subtotal]` + logam + bank + muka + pajak → JUMLAH/TOTAL; Perbedaan + penjelasan; sig RPK.
12. **Struktur BAPK** (§2.6): subtitle = narasi (terbilang); pihak (pemeriksa+SK, bendahara+SK); baris a–g; sig BAPK.
13. **Kuitansi** (§6): tabel form per kuitansi — baris: NO. BKU/HAL (nomor kuitansi; tx tertaut menampilkan `receiptNo`/nomor), Komponen Pembiayaan (BBJ/BM), Jenis Kegiatan (kategori tx pertama), Terima dari (payerName), Terbilang (`#...#`), Untuk Pembayaran (baris lines: uraian, qty×harga=subtotal), Jumlah. DOCX = draft editable; PDF = arsip.

## Review Focus

1. **Kop & blok sah benar per audience** (internal vs dinas) — dipatok test `docKop` + builder per dokumen (Task 1, 3, 4).
2. **RKAS plan migrasi (snapshot kosong) tidak mengarang nama penand tangan** — garis kosong + note provenans — dipatok test (Task 1) + smoke (Task 2).
3. **DOCX lazy-load**: bundle utama tidak memuat `docx` sampai tombol diklik — dipatok smoke (Task 3: cek network/chunk).
4. **Setiap generate tercatat artifact + audit** (docType/format/audience benar) — dipatok smoke (Task 2–4).
5. **Angka benar**: RKAS TOTAL = planTotal = 236.732.832 (data 2026); footer BKU = saldo Dashboard; RPK/BAPK total = nilai tersimpan — dipatok test builder + smoke.

---

### Task 1: Tipe DocumentArtifact + `src/lib/docs/` (types, docKop, builder RKAS) — TDD

**Files:**
- Modify: `src/types.ts` (`DocumentArtifact`, `Audience` via docs/types; `AppData` += `artifacts`)
- Modify: `src/lib/store.ts` (`demo` += `artifacts: []`)
- Create: `src/lib/docs/types.ts`, `src/lib/docs/build-rkas.ts`
- Test: `src/lib/docs/build-rkas.test.ts`, `src/lib/store.test.ts` (+1 test)

**Interfaces:**
- Consumes: `SchoolIdentity`, `BudgetPlan`, `BudgetPlanItem`, `Masters` (Fase 1/4a); `buildTree`, `planTotal` (rkas.ts); `idr` (format).
- Produces (dipakai Task 2–4):
  - `src/lib/docs/types.ts`: `Audience`, `DocSigColumn`, `DocSigBlock`, `DocBody` (bentuk persis keputusan #3)
  - `docKop(school: SchoolIdentity, audience: Audience): string[][]`
  - `sigRkas(plan: BudgetPlan, city: string): DocSigBlock` (keputusan #5/#6)
  - `buildRkasDoc(plan: BudgetPlan, items: BudgetPlanItem[], masters: Masters, audience: Audience): DocBody`
  - `DocumentArtifact` (types.ts) + `AppData.artifacts`

- [ ] **Step 1: Tulis test yang GAGAL** — `src/lib/docs/build-rkas.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { docKop, buildRkasDoc, sigRkas } from './build-rkas'
import type { SchoolIdentity, BudgetPlan, BudgetPlanItem, Masters } from '../../types'

const school: SchoolIdentity = { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', authority: 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', office: 'CABANG DINAS WILAYAH KAB. JOMBANG', city: 'Jombang' }
const plan = (o: Partial<BudgetPlan> = {}): BudgetPlan => ({
  id: 'p1', year: 2026, streamId: 'main', format: 'official', versionType: 'awal',
  status: 'approved', approvedAt: '2026-12-19T00:00:00.000Z', signatoriesSnapshot: [], ...o,
})
const g = (id: string, label: string): BudgetPlanItem => ({ id, planId: 'p1', level: 'group', groupLabel: label, description: '', volume: 0, unit: '', unitPrice: 0, amount: 0, allocations: [], reported: false })
const it = (id: string, parent: string, desc: string, vol: number, price: number): BudgetPlanItem => ({ id, planId: 'p1', parentItemId: parent, level: 'item', description: desc, volume: vol, unit: 'unit', unitPrice: price, amount: vol * price, allocations: [], reported: false })
const masters = (o: Partial<Masters> = {}): Masters => ({
  school, officials: [], decrees: [], expenseCodes: [], categories: [], units: [], months: [],
  accounts: [], streams: [{ id: 'main', name: 'BPOPP Tahap 1', totalAmount: 236732832, rkasFormat: 'official', status: 'active' }], reconciliations: [], ...o,
})

describe('docKop', () => {
  it('dinas: authority + office + schoolName + kode; internal: sekolah + unit + kota', () => {
    const dinas = docKop(school, 'dinas')
    expect(dinas.join('|')).toContain('DINAS PENDIDIKAN PROVINSI JAWA TIMUR')
    expect(dinas.join('|')).toContain('CABANG DINAS WILAYAH KAB. JOMBANG')
    expect(dinas.join('|')).toContain('20540318')
    const internal = docKop(school, 'internal')
    expect(internal.join('|')).toContain('SMK YPM 14 SUMOBITO')
    expect(internal.join('|')).toContain('Jombang')
    expect(internal.join('|')).not.toContain('DINAS PENDIDIKAN')
  })
})

describe('sigRkas', () => {
  it('snapshot ada → nama+NIP terisi; place = kota; 3 kolom sah', () => {
    const p = plan({ signatoriesSnapshot: [
      { role: 'Kepala Cabang Dinas', name: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', nip: '197003161994121004' },
      { role: 'Kepala Sekolah', name: 'H. Maskuri, S.Ag' },
      { role: 'Bendahara BPOPP', name: 'Alfira Tri Emalia, S.Sos' },
    ] })
    const s = sigRkas(p, 'Jombang')
    expect(s.place).toBe('Jombang')
    expect(s.lead).toContain('Telah Di Verifikasi')
    expect(s.columns[0]).toMatchObject({ name: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', nip: '197003161994121004' })
    expect(s.columns).toHaveLength(3)
  })
  it('snapshot KOSONG (migrasi) → nama kosong, TIDAK mengarang; note provenans di doc', () => {
    const s = sigRkas(plan(), 'Jombang')
    expect(s.columns.every(c => !c.name)).toBe(true)
    expect(s.columns.map(c => c.role)).toEqual(['Kepala Cabang Dinas', 'Kepala Sekolah', 'Bendahara Dana BPOPP'])
    const doc = buildRkasDoc(plan(), [], masters(), 'dinas')
    expect(doc.note).toContain('Nur Said')
  })
})

describe('buildRkasDoc', () => {
  const items = [g('g1', '1.5 Sarana Prasarana'), it('i1', 'g1', 'AC DAIKIN 2 PK', 1, 9000000), it('i2', 'g1', 'MEJA', 10, 150000), g('g2', '1.6 Jasa GTT/PTT'), it('i3', 'g2', 'HONOR GTT', 12, 2500000)]
  it('baris: group header + item indent + subtotal group + TOTAL = planTotal', () => {
    const doc = buildRkasDoc(plan(), items, masters(), 'dinas')
    expect(doc.headers).toEqual(['URAIAN', 'VOLUME', 'SATUAN', 'H.SATUAN', 'JUMLAH'])
    const totalRow = doc.rows.find(r => r[0] === 'TOTAL')
    expect(totalRow?.[4]).toBe(9000000 + 1500000 + 30000000) // 40.500.000
    const g1Row = doc.rows.find(r => r[0] === '1.5 Sarana Prasarana')
    expect(g1Row?.[4]).toBe(10500000)
    expect(doc.rows.some(r => typeof r[0] === 'string' && r[0].startsWith('  AC DAIKIN'))).toBe(true)
  })
  it('title memuat versi + tahun; kop dinas memuat kode sekolah', () => {
    const doc = buildRkasDoc(plan({ semesterLabel: 'SEMESTER GENAP' }), items, masters(), 'dinas')
    expect(doc.title).toContain('2026')
    expect(doc.kop.join('|')).toContain('20540318')
  })
  it('subtitle format resmi vs TW', () => {
    expect(buildRkasDoc(plan({ format: 'official' }), items, masters(), 'internal').subtitle).toContain('Format resmi')
    expect(buildRkasDoc(plan({ format: 'tw' }), items, masters(), 'internal').subtitle).toContain('TW')
  })
})
```

Tambahkan di `store.test.ts`: backfill `artifacts` → `[]`.

- [ ] **Step 2: Jalankan test → GAGAL** — Run: `cmd /c "npx vitest run src/lib/docs/"` — Expected: FAIL.
- [ ] **Step 3: Implementasi** — tipe `DocumentArtifact` + `AppData.artifacts` + store backfill; `docs/types.ts` (keputusan #3); `docKop` (keputusan #4); `sigRkas` (keputusan #5/#6 — snapshot → kolom; kosong → nama `undefined` + role kanonik §6); `buildRkasDoc` (keputusan #9; title `'RENCANA KEGIATAN DAN ANGGARAN SEKOLAH'`; subtitle format; note provenans bila snapshot kosong & note plan ada).
- [ ] **Step 4: HIJAU** — Run: `cmd /c "npx vitest run"` — Expected: PASS (85 + baru).
- [ ] **Step 5: GATE + commit**:
```
cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
git add src/types.ts src/lib/store.ts src/lib/docs/ src/lib/store.test.ts src/App.tsx src/lib/masters.test.ts
git commit -m "feat(fase4b): DocumentArtifact + docs/types + docKop + builder RKAS (audience, sig snapshot/provenans) + test"
```

---

### Task 2: Renderer PDF/XLSX + UI RKAS (toggle audience + tombol unduh) + artifact/audit

**Files:**
- Create: `src/lib/docs/render.ts` (`renderDocPdf`, `renderDocXlsx` — dynamic import jspdf/autotable/xlsx; kop+title+table+footer+sig+halaman; pola `exports.ts` existing tapi layout dokumen resmi)
- Modify: `src/components/RkasPlanner.tsx` (toolbar: toggle Internal/Dinas + tombol PDF/XLSX; plan approved saja yang bisa digenerate? — SEMUA status bisa digenerate, draft diberi hint "draft"); `src/App.tsx` (`generateRkas(plan, format, audience)` = builder → renderer → artifact+audit)
- Modify: `src/pages/RkasPage.tsx` (teruskan handlers bila perlu)

**Interfaces:**
- Consumes: `buildRkasDoc` (Task 1); `renderDocPdf/renderDocXlsx` (Task 2); `mutate` audit.
- Produces (Task 3–4): pola `generateX(docType, format, audience)` yang sama untuk kuitansi/BKU/RPK/BAPK.

**Aturan UI (binding):**
- Toolbar planner: `<select>` audience (Internal/Dinas, default Internal) + tombol `PDF` + `XLSX` (canEdit ATAU role kepala_sekolah boleh unduh? — unduh = read-only, BOLEH untuk semua role; generate TIDAK mengubah data).
- Klik → build → render → download → `mutate` artifact (`CREATE/document_artifact`, detail `RKAS {versi} {tahun} · {format} · {audience}`) — artifact TIDAK perlu masuk UI (catatan audit saja) tapi tetap tercatat di AppData.
- Plan `revoked`/`draft`: tetap bisa digenerate (hint kecil "draft — belum disahkan" di toolbar).
- Gagal render (mis. jspdf error) → alert, tidak ada artifact.

- [ ] **Step 1: Implementasi** sesuai binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser**:
  - (a) Migrasi RKAS 2026 → planner → PDF → file terunduh; XLSX → terunduh.
  - (b) Audit memuat 2 entri GENERATE/document_artifact (pdf+xlsx, audience internal).
  - (c) Toggle Dinas → PDF → kop memuat "DINAS PENDIDIKAN PROVINSI JAWA TIMUR" (cek isi file via unduhan manual/evaluate blob size > 0).
  - (d) Plan migrasi: nama penand tangan kosong di PDF (garis), note provenans tampil.
  - (e) 0 console error; pulihkan snapshot.
- [ ] **Step 4: Commit**:
```
git add src/lib/docs/render.ts src/components/RkasPlanner.tsx src/App.tsx src/pages/RkasPage.tsx
git commit -m "feat(fase4b): renderer PDF/XLSX + unduh RKAS per audience + artifact/audit"
```

---

### Task 3: Kuitansi PDF + DOCX (dependensi `docx`) + UI Kuitansi

**Files:**
- Modify: `package.json` + `package-lock.json` (`npm i docx` — versi stabil; lazy-load)
- Create: `src/lib/docs/build-kuitansi.ts`, tambah `renderKuitansiDocx` di `render.ts`
- Modify: `src/pages/KuitansiPage.tsx` (toolbar per kuitansi di modal detail: PDF + DOCX + toggle audience; tombol di baris daftar opsional), `src/App.tsx` (`generateKuitansi(receipt, format, audience)`)
- Test: `src/lib/docs/build-kuitansi.test.ts`

**Interfaces:**
- Consumes: `Receipt`, `ReceiptLine` (Fase 2); `docKop`/`DocBody` (Task 1); `renderKuitansiDocx` (docx lazy).
- Produces: `buildKuitansiDoc(receipt: Receipt, approvers: { kepala?: string; bendahara?: string; penyedia?: string }, audience: Audience): DocBody` (keputusan #13).

**Aturan:**
- Terbilang dibungkus `#...#` (§6).
- "NO. BKU/HAL" = `receipt.number`; baris tx tertaut menampilkan nominal per baris.
- DOCX = draft editable (struktur tabel docx sederhana: kop, judul, tabel baris, blok 3 kolom sah).
- PDF = arsip final (renderDocPdf dengan DocBody kuitansi).
- Approvers: dari `receipt.approverSnapshot` (signed) → role map; draft → nama masters saat generate (kepala_sekolah/bendahara_bopp prioritas) + note "draft — penand tangan saat terbit".

- [ ] **Step 1: `npm i docx`** + test builder yang GAGAL (fixture kuitansi 001/.../BBJ/XII/2026, 2 baris, jumlah 250000 → terbilang `#dua ratus lima puluh ribu#`; sig 3 kolom; approvers snapshot vs draft).
- [ ] **Step 2: Implementasi** builder + renderer DOCX (dynamic import) + UI.
- [ ] **Step 3: GATE** — Expected hijau; **cek bundle**: `npm run build` → chunk `docx` TERPISAH (lazy) — bundle utama tidak memuat docx.
- [ ] **Step 4: Smoke browser**: buat kuitansi dari 2 tx → PDF terunduh; DOCX terunduh (ukuran > 0); artifact+audit; audience toggle; 0 console error; pulihkan.
- [ ] **Step 5: Commit**:
```
git add package.json package-lock.json src/lib/docs/ src/pages/KuitansiPage.tsx src/App.tsx
git commit -m "feat(fase4b): kuitansi PDF+DOCX (docx lazy-load) + builder + UI + artifact/audit"
```

---

### Task 4: BKU + RPK + BAPK builders + renderers + UI

**Files:**
- Create: `src/lib/docs/build-bku.ts`, `build-rpk.ts`, `build-bapk.ts`
- Modify: `src/pages/BkuPage.tsx` (toolbar PDF/XLSX + audience), `src/pages/RpkBapkPage.tsx` (toolbar per dokumen: RPK PDF/XLSX untuk closing terpilih; BAPK PDF/XLSX untuk inspection terpilih), `src/App.tsx` (`generateBku/generateRpk/generateBapk`)
- Test: `src/lib/docs/build-bku.test.ts`, `build-rpk.test.ts`, `build-bapk.test.ts`

**Interfaces:**
- Consumes: `buildBku`/`BkuView` (ledger.ts Fase 2), `CashClosing`/`CashInspection` (Fase 3), `docKop`/`DocBody`/renderer (Task 1–2).
- Produces:
  - `buildBkuDoc(view: BkuView, year: number, school: SchoolIdentity, audience: Audience): DocBody` (keputusan #10; sig BKU §6: "KAB. JOMBANG, [tanggal]": Kepala Sekolah · Bendahara)
  - `buildRpkDoc(c: CashClosing, school: SchoolIdentity, audience: Audience): DocBody` (keputusan #11; sig RPK §6)
  - `buildBapkDoc(x: CashInspection, school: SchoolIdentity, audience: Audience): DocBody` (keputusan #12; subtitle = narasi; sig: Pemeriksa · Bendahara Pengeluaran Pembantu)

**Aturan:**
- BKU: sumber = `buildBku` (App) untuk stream main tahun aktif; footer SALDO BANK/KAS/TOTAL; per bulan seksi + SALDO SEBELUMNYA.
- RPK/BAPK: digenerate dari dokumen TERSIMPAN (closing/inspection terpilih) — nilai snapshot, bukan hitung ulang.
- UI: di tabel RPK/BAPK, baris dokumen punya tombol PDF+XLSX (atau tombol di modal detail); toggle audience global halaman.

- [ ] **Step 1: Test builder GAGAL** (fixture: BkuView 2 bulan → baris seksi+saldo sebelumnya+footer; RPK Juni fixture §2.5 → a–e + Terdiri Dari + TOTAL 23.461.000 + Perbedaan 0 + sig; BAPK fixture §2.6 → narasi + a–g + e=23.461.000 g=0 + sig).
- [ ] **Step 2: Implementasi** builders + renderers + UI + artifact/audit.
- [ ] **Step 3: GATE** — Expected hijau.
- [ ] **Step 4: Smoke browser**: BKU PDF/XLSX (footer = saldo Dashboard); RPK PDF (tutup buku Juni fixture → TOTAL benar); BAPK PDF (narasi Senin 30 Mar); artifact+audit; 0 console error; pulihkan.
- [ ] **Step 5: Commit**:
```
git add src/lib/docs/ src/pages/BkuPage.tsx src/pages/RpkBapkPage.tsx src/App.tsx
git commit -m "feat(fase4b): generator BKU/RPK/BAPK PDF+XLSX per audience + artifact/audit"
```

---

### Task 5: Dokumentasi + merge + push + verifikasi CI/live

**Files:** Modify `PRODUCT.md` (capabilities: generator dokumen per halaman + audience + DOCX kuitansi; sebut dependensi `docx`), `README.md` (struktur += `lib/docs/`).

- [ ] **Step 1: Update dokumen + commit** (SEBELUM merge): `git commit -m "docs(fase4b): generator dokumen + docx di PRODUCT/README"`
- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — skill `finishing-a-development-branch`: merge ke `main` lokal, push → auto-deploy.
- [ ] **Step 4: Verifikasi live** — bundle hash baru (beda dari `index-CuRPRXXn.js`); marker (`REGISTRASI PENUTUPAN`, `BERITA ACARA`, `Buku Kas Umum` PDF title, `docx` chunk terpisah); 0 console error; CI `success`.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan 4b, langkah berikutnya: **Fase 5 mesin validasi R1–R15** (plan susulan — dependensi: renderer 4b untuk ekspor anomali).

---

## Setelah task 5

- Catat hasil di ledger (`.superpowers/sdd/2026-12-19-bpopp-fase4b-generator-dokumen/progress.md`).
- **Fase 5 (plan berikutnya)**: mesin validasi R1–R15 + antrean Anomali + tinjau (reviewed/exempted/fixed) + "Periksa Pembukuan" + ekspor PDF/XLSX (memakai `render.ts` 4b) + DocumentArtifact docType 'anomali'.
- Keputusan produk yang MASIH menunggu user (tidak blocker): filter periode Laporan; lupa sandi; kebijakan register.