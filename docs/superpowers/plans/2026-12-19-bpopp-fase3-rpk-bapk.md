# Fase 3 — RPK dan BAPK: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Penutupan kas bulanan (RPK) dan pemeriksaan kas (BAPK) per bulan: penerimaan/pengeluaran/saldo terisi otomatis dari ledger, bendahara menginput rincian fisik (pecaahan uang, logam, saldo bank, muka, pajak), total & selisih terhitung, narasi BAPK + pemilihan SK otomatis per tanggal, rantai tanggal penutupan otomatis.

**Architecture:** Logika murni (total pecahan, terbilang tanggal, pemilihan SK, saldo per akhir bulan, rantai) di `src/lib/closing.ts` dengan TDD penuh; UI satu halaman baru **RPK & BAPK** dua panel (RPK di atas, BAPK di bawah) dengan modal create/edit — mengikuti pola Kuitansi (Task 4 Fase 2). Data snapshot: dokumen tersimpan = nilai saat save (bukan hitung ulang saat render).

**Tech Stack:** React 19 + Vite 6 + TypeScript strict, Vitest, localStorage (`simbopp-ypm-data-v1` + masters), lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` — bagian 2.5 (RPK: field, "Terdiri Dari", rumus teramati), 2.6 (BAPK: narasi, pihak+SK, baris a–g, rumus), 3.3 (CashClosing & CashInspection), 5.7–5.8 (alur), 6 (struktur dokumen), 9 (Fase 3), 10 (keputusan #1, #6).

## Global Constraints

- Gerbang tiap task: `npx tsc -b --pretty false && npx vitest run && npm run build` — semua hijau (`gate.sh` workspace SDD, via `cmd /c`).
- **Tidak ada auto-koreksi.** Sistem mengisi otomatis hanya field yang memang sumbernya ledger (a/b/c RPK; f BAPK); sisanya input manusia. Selisih ≠ 0 WAJIB penjelasan (validasi input, bukan perbaikan data). Mesin R1–R15 penuh = Fase 5.
- **Snapshot dokumen**: nilai tersimpan saat save; render tidak menghitung ulang.
- Satu dokumen per (tahun, bulan, stream) — duplikat ditolak UI.
- Dokumen `signed` bersifat read-only (pola kuitansi Fase 2).
- Dua aliran tidak digabung; RPK/BAPK Fase 3 hanya untuk stream `main` (ledger aktif). Stream unreconciled tidak menerima penutupan.
- Rupiah tanpa desimal; UI Indonesia; nomenklatur BPOPP; `noUnusedLocals` aktif.
- Data browser lama tetap termuat (backfill `{...demo, ...parsed}`).
- Dev server smoke: `Start-Process cmd.exe '/c npx vite --port 5199 --strictPort' -WindowStyle Hidden`; origin `localhost:5199` (data 2026 + sesi Firebase).

## Keputusan desain yang mengikat task (turunan spec + celah yang ditutup)

1. **Rumus RPK (rumus teramati §2.5, dipertahankan persis):**
   - `receiptsTotal` (a) = Σ penerimaan bulan itu (ledger); `expensesTotal` (b) = Σ pengeluaran bulan itu; `bkuBalance` (c) = **a − b** (saldo bulan berjalan, BUKAN carry-over).
   - `cashBalance` (d) = default **c** (pola teramati: d = c di semua bulan terisi), bisa diedit bendahara.
   - `paperTotal` = Σ (pecahan × lembar) untuk DENOM = [100.000, 50.000, 20.000, 10.000, 5.000, 2.000, 1.000] (§4 — baris 1.000 ikut semua bulan, memperbaiki template lama yang tidak seragam).
   - `subTotal` = coins + bankBalance + activityAdvance + taxUnpaid; `total` = paperTotal + subTotal.
   - `difference` = total − (cashBalance + bankBalance); jika ≠ 0, `differenceExplanation` WAJIB diisi (alert saat save).
2. **Rantai penutupan**: `previousClosingDate` otomatis = `closingDate` penutupan bulan sebelumnya (dalam tahun sama, stream sama); kosong bila tidak ada. Read-only di UI.
3. **Penutup kas (RPK)**: prefill dari officials — posisi `bendahara_pengeluaran_pembantu` → fallback `bendahara_bopp`, prioritas `terverifikasi` → `menunggu_sk` → `historis` → fallback nama user; **editable**. Saat tanda tangan: `signedAt` + snapshot nama tersimpan.
4. **BAPK a–g (§2.6)**: a (Uang Tunai), b (Saldo Bank), c (Uang Muka), d (Pajak) = input fisik; prefill dari RPK bulan itu bila ada (a = paperTotal + coins; b/c/d = bankBalance/activityAdvance/taxUnpaid RPK). `balancePerCash` (e) = a+b+c+d (hitung saat save). `balancePerBku` (f) = **otomatis read-only** dari ledger: saldo kumulatif (bank+kas+opening) sampai akhir bulan itu. `difference` (g) = e − f (hitung saat save).
5. **Narasi BAPK otomatis** dari `inspectionDate` (default hari ini, editable): `Pada hari ini ${Hari}, Tanggal ${TerbilangTanggal} Bulan ${NamaBulan} Tahun ${TerbilangTahun} yang bertanda tangan di bawah ini:` — Hari dari kalender NYATA (getDay; Minggu..Sabtu), tanggal & tahun lewat `numberToWords` (kapital awal), bulan nama kanonik. Tersimpan di dokumen (snapshot narasi).
6. **Pemilihan SK otomatis per tanggal** (§3.1 Decree): pemeriksa = `pemeriksaan_kas` dengan `date ≤ inspectionDate` terbaru; bendahara = `pengangkatan_bendahara` yang `validFrom ≤ date ≤ validTo` (field kosong = terbuka). **Tidak memblokir** bila tidak ada (BAPK sebelum SK pemeriksaan = anomali R14, Fase 5) — UI menampilkan peringatan `hint` saja.
7. **Pihak BAPK**: prefill inspector = posisi `pemeriksa` (prioritas sama #3), treasurer = posisi `bendahara_bopp`; keduanya editable; `signatureSnapshot` = {inspector, treasurer} saat save.
8. **Status**: RPK & BAPK sama-sama `draft | signed`; signed read-only.
9. **Halaman baru `RPK & BAPK`** (nav sidebar, ikon `ClipboardCheck`, setelah Kuitansi; bottomNav tidak berubah). Dua panel: RPK (tabel bulan) + BAPK (tabel bulan).
10. **Field snapshot nama** (bukan id pejabat) untuk penandatangan — dokumen historis tidak boleh ikut berubah saat master diedit (konsisten dengan keputusan snapshot Fase 1).
11. `numberToWords(n)` diekspor ADITIF dari `receipts.ts` (algoritma terbilang yang sudah teruji); `MONTH_NAMES` diekspor aditif dari `ledger.ts`. Tidak ada fungsi lama yang diubah/dihapus.
12. AppData += `closings: CashClosing[]`, `inspections: CashInspection[]` (backfill `[]`).

## Review Focus

1. **Browser lama tanpa key `closings`/`inspections`** harus tetap load tanpa crash — dipatok test store (Task 1).
2. **Isian otomatis RPK/BAPK tidak boleh melenceng dari ledger**: a/b/c RPK = penerimaan/pengeluaran/saldo bulan itu; f BAPK = saldo kumulatif sampai akhir bulan — dihitung dari transaksi posted stream `main` — dipatok test `balanceAtMonthEnd` + `buildBku` integration (Task 1) + smoke (Task 2–3).
3. **Selisih ≠ 0 wajib penjelasan** (tidak ada auto-fix): save tanpa penjelasan saat selisih ≠ 0 ditolak — dipatok aturan UI + smoke (Task 2).
4. **Hari pada narasi harus kalender nyata** (kelas R11: 30 Maret 2026 = SENIN, dokumen lama salah tulis "Selasa") — dipatok test narasi (Task 1).
5. **SK terpilih per periode**: Jan–Jun → SK 4604, Jul–Des → SK 4786; SK pemeriksaan baru ada sejak 15 Jun 2026 → BAPK Jan–Mei tidak boleh menampilkan SK pemeriksaan (peringatan, bukan blokir) — dipatok test `pickDecrees` (Task 1) + smoke (Task 3).

---

### Task 1: Tipe + `src/lib/closing.ts` (pecahan, narasi, SK, saldo per akhir bulan) + backfill store — TDD

**Files:**
- Modify: `src/types.ts` (`CashClosing`, `CashInspection`, `AppData` += `closings`, `inspections`)
- Modify: `src/lib/store.ts` (`demo` += `closings: [], inspections: []`)
- Modify: `src/lib/receipts.ts` (ekspor aditif `numberToWords`)
- Modify: `src/lib/ledger.ts` (ekspor aditif `MONTH_NAMES`)
- Create: `src/lib/closing.ts`
- Test: `src/lib/closing.test.ts`, `src/lib/store.test.ts` (tambah describe)

**Interfaces:**
- Consumes: `Decree`, `Official`, `Transaction`, `Account` (existing/Fase 1–2); `numberToWords` (receipts.ts); `MONTH_NAMES` (ledger.ts); `buildBku` (ledger.ts) untuk isian otomatis UI.
- Produces (dipakai Task 2–3):
  - `DENOMS: number[]` = `[100000, 50000, 20000, 10000, 5000, 2000, 1000]`
  - `paperTotal(paper: { denom: number; count: number }[]): number`
  - `closingTotals(b: { paper: { denom: number; count: number }[]; coins: number; bankBalance: number; activityAdvance: number; taxUnpaid: number; cashBalance: number }): { paperTotal: number; subTotal: number; total: number; difference: number }`
  - `balanceAtMonthEnd(a: { txs: Transaction[]; accounts: Account[]; openingBalance: number; streamId?: string; year: number; month: number }): number`
  - `previousClosingDate(closings: CashClosing[], year: number, month: number): string | undefined`
  - `pickDecrees(decrees: Decree[], date: string): { inspection?: Decree; treasurer?: Decree }`
  - `bapkNarrative(date: string): string`
  - `CASH_DAYS: string[]` (Minggu..Sabtu) — diekspor untuk UI
  - Tipe: `CashClosing = { id: string; year: number; month: number; streamId: string; closingDate: string; closingOfficer: string; previousClosingDate?: string; receiptsTotal: number; expensesTotal: number; bkuBalance: number; cashBalance: number; paper: { denom: number; count: number }[]; coins: number; bankBalance: number; activityAdvance: number; taxUnpaid: number; paperTotal: number; subTotal: number; total: number; difference: number; differenceExplanation?: string; status: 'draft' | 'signed'; signedAt?: string; importSource?: string }`; `CashInspection = { id: string; year: number; month: number; streamId: string; inspectionDate: string; inspector: string; inspectorDecreeId?: string; treasurer: string; treasurerDecreeId?: string; cash: number; bankBalance: number; activityAdvance: number; taxUnpaid: number; balancePerCash: number; balancePerBku: number; difference: number; narrative: string; signatureSnapshot: { inspector: string; treasurer: string }; status: 'draft' | 'signed'; signedAt?: string; importSource?: string }`

- [ ] **Step 1: Tulis test yang GAGAL** — `src/lib/closing.test.ts` (fixture = angka teramati dokumen Juni §2.5/§2.6):

```ts
import { describe, it, expect } from 'vitest'
import { DENOMS, paperTotal, closingTotals, balanceAtMonthEnd, previousClosingDate, pickDecrees, bapkNarrative } from './closing'
import type { Transaction, Account, Decree, CashClosing } from '../types'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-06-10', type: 'expense', description: 'x',
  category: 'c', amount: 1000, method: 'Tunai', status: 'posted', createdAt: '', createdBy: 'u', ...o,
})
const acc = (o: Partial<Account> = {}): Account => ({ id: 'a1', streamId: 'main', type: 'cash', name: 'Kas', openingBalance: 0, ...o })

describe('pecaahan uang (RPK)', () => {
  it('DENOMS sesuai §4: 100rb..1rb termasuk 1.000 semua bulan', () => {
    expect(DENOMS).toEqual([100000, 50000, 20000, 10000, 5000, 2000, 1000])
  })
  it('paperTotal: kasus teramati Juni (63×100rb + 1×20rb + 1×2rb + 1×1rb = 6.323.000)', () => {
    const paper = [
      { denom: 100000, count: 63 }, { denom: 20000, count: 1 },
      { denom: 2000, count: 1 }, { denom: 1000, count: 1 },
    ]
    expect(paperTotal(paper)).toBe(6323000)
    expect(paperTotal([])).toBe(0)
  })
  it('closingTotals: TOTAL & Perbedaan kasus Juni = 23.461.000 / selisih 0', () => {
    const t = closingTotals({
      paper: [{ denom: 100000, count: 63 }, { denom: 20000, count: 1 }, { denom: 2000, count: 1 }, { denom: 1000, count: 1 }],
      coins: 412, bankBalance: 17137588, activityAdvance: 0, taxUnpaid: 0, cashBalance: 6323412,
    })
    expect(t.paperTotal).toBe(6323000)
    expect(t.subTotal).toBe(17138000)          // 412 + 17.137.588
    expect(t.total).toBe(23461000)
    expect(t.difference).toBe(0)               // 23.461.000 − (6.323.412 + 17.137.588)
  })
  it('closingTotals: selisih terdeteksi bila fisik ≠ kas+bank', () => {
    const t = closingTotals({ paper: [{ denom: 100000, count: 1 }], coins: 0, bankBalance: 0, activityAdvance: 0, taxUnpaid: 0, cashBalance: 90000 })
    expect(t.total).toBe(100000)
    expect(t.difference).toBe(10000)           // 100.000 − (90.000 + 0)
  })
})

describe('saldo kumulatif sampai akhir bulan (f BAPK)', () => {
  it('opening + akun + net posted sampai akhir bulan, lintas bulan', () => {
    const v = balanceAtMonthEnd({
      txs: [
        tx({ id: '1', date: '2026-05-20', type: 'income', amount: 1000000 }),
        tx({ id: '2', date: '2026-06-10', type: 'expense', amount: 400000 }),
        tx({ id: '3', date: '2026-06-30', type: 'income', amount: 100000 }),
        tx({ id: '4', date: '2026-07-01', type: 'expense', amount: 999999 }), // di luar
      ],
      accounts: [acc({ id: 'ak', type: 'cash' })], openingBalance: 50000, year: 2026, month: 6,
    })
    expect(v).toBe(1000000 - 400000 + 100000 + 50000) // 750.000 (Mei + Juni; Jul di luar)
  })
  it('hanya posted + stream sama; void/draft/stream lain diabaikan', () => {
    const v = balanceAtMonthEnd({
      txs: [tx({ id: '1', amount: 500 }), tx({ id: '2', amount: 700, status: 'void' }), tx({ id: '3', amount: 900, streamId: 'legacy-52jt' })],
      accounts: [], openingBalance: 0, streamId: 'main', year: 2026, month: 6,
    })
    expect(v).toBe(500)
  })
})

describe('rantai penutupan', () => {
  const c = (month: number, closingDate: string): CashClosing => ({
    id: 'c' + month, year: 2026, month, streamId: 'main', closingDate, closingOfficer: 'x',
    receiptsTotal: 0, expensesTotal: 0, bkuBalance: 0, cashBalance: 0, paper: [], coins: 0,
    bankBalance: 0, activityAdvance: 0, taxUnpaid: 0, paperTotal: 0, subTotal: 0, total: 0,
    difference: 0, status: 'draft',
  })
  it('bulan berikutnya menunjuk closingDate bulan sebelumnya', () => {
    expect(previousClosingDate([c(1, '2026-01-31'), c(2, '2026-02-28')], 2026, 3)).toBe('2026-02-28')
  })
  it('tidak ada penutupan sebelumnya → undefined; bulan lain/tahun lain diabaikan', () => {
    expect(previousClosingDate([c(1, '2026-01-31')], 2026, 1)).toBeUndefined()
    expect(previousClosingDate([c(2, '2026-02-28')], 2026, 1)).toBeUndefined()
    expect(previousClosingDate([{ ...c(2, '2025-02-28'), year: 2025 }], 2026, 3)).toBeUndefined()
  })
})

describe('pemilihan SK otomatis (§3.1)', () => {
  const decrees: Decree[] = [
    { id: 'sk-p', kind: 'pemeriksaan_kas', number: '400.3/3336/101.01/2026', date: '2026-06-15', issuer: 'Dinas' },
    { id: 'sk-b1', kind: 'pengangkatan_bendahara', number: '4604/104/12/37/SK/VII/2025', issuer: 'Sekolah', validFrom: '2026-01-01', validTo: '2026-06-30' },
    { id: 'sk-b2', kind: 'pengangkatan_bendahara', number: '4786/104/12/37/SK/VII/2026', issuer: 'Sekolah', validFrom: '2026-07-01', validTo: '2026-12-31' },
  ]
  it('Maret 2026: bendahara SK 4604; SK pemeriksaan BELUM ada (terbit 15 Jun)', () => {
    const p = pickDecrees(decrees, '2026-03-15')
    expect(p.treasurer?.number).toBe('4604/104/12/37/SK/VII/2025')
    expect(p.inspection).toBeUndefined()
  })
  it('Agustus 2026: bendahara SK 4786; pemeriksaan SK 400.3', () => {
    const p = pickDecrees(decrees, '2026-08-01')
    expect(p.treasurer?.number).toBe('4786/104/12/37/SK/VII/2026')
    expect(p.inspection?.number).toBe('400.3/3336/101.01/2026')
  })
  it('tepi 30 Jun: masih SK 4604 (validTo inklusif)', () => {
    expect(pickDecrees(decrees, '2026-06-30').treasurer?.number).toBe('4604/104/12/37/SK/VII/2025')
  })
})

describe('narasi BAPK (kalender nyata — kelas R11)', () => {
  it('30 Maret 2026 = SENIN (dokumen lama salah "Selasa")', () => {
    const n = bapkNarrative('2026-03-30')
    expect(n).toContain('Senin')
    expect(n).toContain('Tanggal Tiga Puluh')
    expect(n).toContain('Bulan Maret')
    expect(n).toContain('Tahun Dua Ribu Dua Puluh Enam')
    expect(n).not.toContain('Selasa')
  })
  it('format lengkap: "Pada hari ini ... yang bertanda tangan di bawah ini:"', () => {
    const n = bapkNarrative('2026-06-15') // Senin
    expect(n.startsWith('Pada hari ini Senin, Tanggal')).toBe(true)
    expect(n.endsWith('yang bertanda tangan di bawah ini:')).toBe(true)
  })
  it('tanggal 1 = Satu; 31 Mei 2026 = MINGGU (verifikasi dari jangkar 30 Mar = Senin)', () => {
    expect(bapkNarrative('2026-05-01')).toContain('Tanggal Satu')
    expect(bapkNarrative('2026-05-31')).toContain('Minggu') // 31 Mei 2026 = Minggu (15 hari sebelum 15 Jun Senin)
  })
})
```

Tambahkan di `src/lib/store.test.ts` (describe baru):

```ts
describe('backfill AppData Fase 3', () => {
  it('data lama tanpa closings/inspections → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.closings).toEqual([])
    expect(d.inspections).toEqual([])
  })
})
```

- [ ] **Step 2: Jalankan test → GAGAL** — Run: `cmd /c "npx vitest run src/lib/closing.test.ts src/lib/store.test.ts"` — Expected: FAIL.
- [ ] **Step 3: Implementasi**:
  - `src/types.ts`: tipe `CashClosing` & `CashInspection` persis Interfaces di atas; `AppData` += `closings: CashClosing[]; inspections: CashInspection[]`.
  - `src/lib/store.ts`: `demo` += `closings: [], inspections: []`.
  - `src/lib/receipts.ts`: ekstrak `numberToWords(n: number): string` (algoritma scale yang ada + `nol`; negatif/non-integer → RangeError) dan jadikan `rupiahTerbilang` pembungkus validasi + `numberToWords`. Perilaku `rupiahTerbilang` tidak boleh berubah (51 test lama harus tetap hijau).
  - `src/lib/ledger.ts`: `export const MONTH_NAMES = [...]` (tambah `export` — nilai sama).
  - `src/lib/closing.ts`:
    - `DENOMS`, `paperTotal` (Σ denom×count, count ≥ 0).
    - `closingTotals`: keputusan #1 (paperTotal; subTotal = coins+bank+muka+pajak; total; difference = total − (cashBalance + bankBalance)).
    - `balanceAtMonthEnd`: filter posted + `txStreamId` (default 'main') + `date.slice(0,7) <= YYYY-MM` (pad 2 digit) → openingBalance + Σ openingBalance akun stream + net (income +, expense −).
    - `previousClosingDate`: closings filter year+streamId 'main'+month < bulan target → max closingDate; undefined bila kosong. (Bulan < bulan target URUT: gunakan `m.month < month`.)
    - `pickDecrees`: inspection = `kind==='pemeriksaan_kas'` && `date && date <= target` → ambil `date` terbaru; treasurer = `kind==='pengangkatan_bendahara'` && (`!validFrom || validFrom <= target`) && (`!validTo || validTo >= target`).
    - `bapkNarrative(date)`: hari = `CASH_DAYS[new Date(date+'T00:00:00').getDay()]` (parse lokal agar bebas timezone); tanggal = kapital(`numberToWords(d)`); bulan = `MONTH_NAMES[m-1]`; tahun = kapital(`numberToWords(y)`); template keputusan #5.
- [ ] **Step 4: Jalankan test → HIJAU** — Run: `cmd /c "npx vitest run"` — Expected: PASS (58 + semua baru).
- [ ] **Step 5: GATE + commit**:
```
cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
git add src/types.ts src/lib/store.ts src/lib/receipts.ts src/lib/ledger.ts src/lib/closing.ts src/lib/closing.test.ts src/lib/store.test.ts
git commit -m "feat(fase3): tipe RPK/BAPK + lib/closing.ts (pecaahan, narasi kalender nyata, SK per periode, saldo akhir bulan) + backfill + test"
```

---

### Task 2: Halaman RPK & BAPK — panel RPK (penutupan bulanan) + nav + wiring App

**Files:**
- Create: `src/pages/RpkBapkPage.tsx` (Task 2: kerangka halaman + panel RPK; panel BAPK menyusul Task 3)
- Modify: `src/types.ts` (`Page` += `'RPK & BAPK'`)
- Modify: `src/components/nav.tsx` (entri `{ name: 'RPK & BAPK', icon: ClipboardCheck }` setelah Kuitansi)
- Modify: `src/App.tsx` (`case 'RPK & BAPK'`; helpers `saveClosing` / `signClosing` + audit; prefill penutup kas keputusan #3)

**Interfaces:**
- Consumes: `buildBku` (Task 2 Fase 2) untuk a/b per bulan; `closingTotals`, `previousClosingDate`, `DENOMS` (Task 1); `masters` (pejabat); `mutate` audit.
- Produces (Task 3): kerangka halaman + pola modal yang sama dipakai panel BAPK; helpers App `saveClosing(next: CashClosing, action: 'CREATE'|'UPDATE'|'DELETE', detail: string)`.

**Aturan UI (binding):**
- **Panel RPK**: judul "Registrasi Penutupan Kas (RPK)" + hint "a–c terisi otomatis dari ledger; rincian fisik input bendahara; selisih ≠ 0 wajib penjelasan." Tabel: Bulan · Tgl Penutupan · a Penerimaan · b Pengeluaran · c Saldo BKU · d Saldo Kas · Total · Selisih · Status · Aksi (detail/edit, hapus bila draft). Tombol **Tutup buku bulan** (canEdit).
- **Modal Tutup/Edit**: pilih Bulan (select 1..12; default = bulan terbesar yang belum ditutup; duplikat → alert "RPK bulan X sudah ada"). Tgl penutupan (default today; untuk bulan berjalan). **a/b/c read-only** (tampil dari `buildBku`: income/expense bulan itu; c = a − b) + tombol "Ambil ulang dari ledger" tidak perlu (selalu fresh saat modal dibuka). d (Saldo Kas) default = c, editable. Rincian fisik: 7 baris pecahan (DENOMS, input count) + Uang Logam + Saldo Bank + Uang Muka + Pajak Belum Setor. Live: JUMLAH kertas, JUMLAH (subTotal), TOTAL, SELISIH. Penjelasan perbedaan (textarea) — **wajib bila selisih ≠ 0** (alert saat save). Penutup kas (prefill keputusan #3, editable). `previousClosingDate` tampil read-only (rantai otomatis).
- Save → hitung `closingTotals` → `onMutate` CREATE/UPDATE entity `closing` detail `RPK {bulan} {tahun} · total {idr} · selisih {idr}`.
- **Tanda tangan** (detail modal, status draft): button "Tandai ditandatangani" → status signed + `signedAt` + snapshot penutup kas; audit UPDATE. Signed → read-only (tidak ada edit/hapus; hanya lihat).
- **Hapus** (draft saja): confirm + audit DELETE.
- Semua nilai Rupiah input lewat `rupiahInput`; count pecahan integer ≥ 0.

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (localhost:5199; snapshot & pulihkan data):
  - (a) Nav "RPK & BAPK" muncul; panel RPK tampil.
  - (b) Tutup buku Juni 2026 → a/b/c = angka ledger Juni (cek via evaluate terhadap `buildBku`/data), isi fisik sesuai kas ledger → selisih 0 → save → row tampil.
  - (c) Selisih ≠ 0 tanpa penjelasan → save ditolak (alert).
  - (d) Tutup buku Juli → previousClosingDate otomatis = tgl penutupan Juni.
  - (e) Duplikat Juni → ditolak.
  - (f) Tanda tangan → status signed; edit/hapus tidak tersedia.
  - (g) 0 console error; pulihkan snapshot.
- [ ] **Step 4: Commit**:
```
git add src/pages/RpkBapkPage.tsx src/types.ts src/components/nav.tsx src/App.tsx
git commit -m "feat(fase3): halaman RPK & BAPK — panel RPK (isian ledger otomatis, fisik manual, selisih+penjelasan, rantai, tanda tangan) + audit"
```

---

### Task 3: Panel BAPK (pemeriksaan kas bulanan) di halaman yang sama

**Files:**
- Modify: `src/pages/RpkBapkPage.tsx` (panel BAPK + modal)
- Modify: `src/App.tsx` (helpers `saveInspection` / `signInspection` + audit; prefill inspector/treasurer)

**Interfaces:**
- Consumes: `bapkNarrative`, `pickDecrees`, `balanceAtMonthEnd`, `DENOMS` (Task 1); RPK bulan itu (prefill a–d keputusan #4); `buildBku`/`balanceAtMonthEnd` untuk f; `masters.decrees` + `masters.officials`.
- Produces: tidak ada konsumen baru (generator dokumen BAPK = Fase 4).

**Aturan UI (binding):**
- **Panel BAPK**: judul "Berita Acara Pemeriksaan Kas (BAPK)" + hint "narasi, SK, dan saldo BKU terisi otomatis; a–d input hasil pemeriksaan." Tabel: Bulan · Tgl Pemeriksaan · e Saldo theo KAS · f Saldo theo BKU · g Selisih · Status · Aksi. Tombol **Buat BAPK** (canEdit). (Kolom e/f/g ditulis "Saldo Menurut KAS"/"Saldo Menurut BKU".)
- **Modal Buat/Edit**: Tanggal pemeriksaan (default today). Narasi read-only (live dari `bapkNarrative`) + pratinjau pihak: Pemeriksa (prefill officials `pemeriksa`, editable) + SK pemeriksaan (otomatis `pickDecrees`; **hint peringatan** bila tidak ada: "Belum ada SK pemeriksaan berlaku pada tanggal ini" — tidak memblokir); Bendahara (prefill `bendahara_bopp`, editable) + SK bendahara (otomatis per periode). Input a Uang Tunai, b Saldo Bank, c Uang Muka, d Pajak — prefill dari RPK bulan itu bila ada (a = paperTotal+coins; b/c/d sesuai RPK), editable. **f read-only** = `balanceAtMonthEnd(..., year, month)` (tampil + label "otomatis dari ledger"). Live: e = a+b+c+d; g = e − f (warna merah bila ≠ 0 — tampilan saja, bukan blokir).
- Save → hitung e/g + narrative + signatureSnapshot → CREATE/UPDATE entity `inspection` detail `BAPK {bulan} {tahun} · selisih {idr}`.
- **Tanda tangan**: like RPK (draft → signed + signedAt; signed read-only). Hapus (draft saja) + confirm + audit DELETE.
- Duplikat (tahun, bulan) → alert.

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (snapshot & pulihkan):
  - (a) Buat BAPK Maret 2026 dengan tanggal pemeriksaan 2026-03-30 → narasi memuat "Senin" + "Tanggal Tiga Puluh" + "Bulan Maret"; SK bendahara = 4604; **SK pemeriksaan kosong + hint peringatan** (sebelum 15 Jun).
  - (b) Buat BAPK Agustus 2026 → SK pemeriksaan 400.3 + bendahara 4786; f = saldo kumulatif ledger Agu (cek evaluate).
  - (c) Prefill dari RPK Juni (bila Task 2 smoke dibuat ulang): a = paperTotal+coins RPK.
  - (d) Selisih ≠ 0 tampil tapi save tetap jalan (bukan blokir; R9 Fase 5).
  - (e) Tanda tangan → signed read-only; 0 console error; pulihkan snapshot.
- [ ] **Step 4: Commit**:
```
git add src/pages/RpkBapkPage.tsx src/App.tsx
git commit -m "feat(fase3): panel BAPK — narasi kalender nyata, SK otomatis per periode, saldo BKU otomatis, a–g + audit"
```

---

### Task 4: Dokumentasi + merge + push + verifikasi CI/live

**Files:**
- Modify: `PRODUCT.md` (capabilities "12 halaman" → **"13 halaman"** + sebut RPK & BAPK)
- Modify: `README.md` (struktur += `pages/RpkBapkPage.tsx`, `lib/closing.ts`)

- [ ] **Step 1: Update dokumen + commit** (SEBELUM merge):
```
git add README.md PRODUCT.md
git commit -m "docs(fase3): 13 halaman + struktur RPK/BAPK/closing"
```
- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — skill `finishing-a-development-branch`: merge ke `main` lokal (preferensi user), push → GitHub Actions auto-deploy.
- [ ] **Step 4: Verifikasi live** — tunggu ~3–5 menit; `https://simbpopp-ypm.web.app`: bundle hash baru (beda dari `index-BBy9VZ7g.js`), marker bundle (`Registrasi Penutupan`, `bapkNarrative`/`Pemeriksaan Kas`, `simbopp-ypm-data-v1`), 0 console error; GitHub API `actions/runs?head_sha=<merge sha>` → `success`.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan Fase 3, rumus yang dipertahankan dari dokumen lama, langkah berikutnya (Fase 4 generator dokumen RKAS/kuitansi/BKU/RPK/BAPK PDF-XLSX-DOCX; Fase 5 mesin R1–R15).

---

## Setelah task 4

- Catat hasil di ledger plan ini (`.superpowers/sdd/2026-12-19-bpopp-fase3-rpk-bapk/progress.md`) — dibuat saat eksekusi.
- Keputusan produk yang MASIH menunggu user (tidak blocker): filter periode Laporan; fitur lupa sandi; kebijakan register.
- Fase 4 (RKAS berversi + generator PDF/XLSX/DOCX, template internal vs dinas) adalah plan berikutnya — design doc bagian 9.