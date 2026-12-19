# Fase 2 — Transaksi, Kuitansi, dan BKU: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Satu transaksi menjadi sumber data seluruh pencatatan kas: transaksi diperluas (akun bank/kas, transfer berpasangan, periode honor), kuitansi kanonik bernomor SEQ global + terbilang otomatis, dan BKU menjadi view otomatis per bulan dengan saldo bank/kas/total.

**Architecture:** Logika murni (terbilang, penomoran, view BKU) tinggal di `src/lib/` dengan TDD penuh; UI (EntityModal, halaman Transaksi+, Kuitansi, BKU) tipis dan konsumsinya lewat `onMutate`/audit trail yang sudah ada. Data lama 27 transaksi 2026 tetap berjalan tanpa rewrite: field baru OPSIONAL, derivasi view-only (`streamId ?? 'main'`, `method 'Tunai' → kas`).

**Tech Stack:** React 19 + Vite 6 + TypeScript strict (`noUnusedLocals`), Vitest, localStorage (`simbopp-ypm-data-v1` + `simbopp-ypm-masters-v1`), lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` — bagian 3.3 (Pelaksanaan/buku kas), 3.5 (pemetaan tipe), 4 (pilihan standar: nomor kuitansi kanonik, TW kalender), 5 (alur 3–6), 6 (struktur BKU & kuitansi), 8.3–8.5, 9 (Fase 2), 10 (keputusan user #1, #2, #6).

## Global Constraints

- Gerbang tiap task: `npx tsc -b --pretty false && npx vitest run && npm run build` — semua hijau (pakai `gate.sh` workspace SDD; di Windows jalankan via `cmd /c`).
- **Fungsi lama tidak boleh dihilangkan** karena perubahan struktur. Pengecualian tunggal yang disengaja & disetujui desain (§8.5): call `useSortable` untuk `bkuSort` di App.tsx dilepas saat halaman BKU beralih ke view bulanan — fungsi `buildBkuRows` di `exports.ts` TETAP ada dan tetap ter-ekspor.
- **Tidak ada auto-koreksi data.** Validasi hanya saat input (form menolak nilai tidak sah); mesin anomali R1–R15 adalah Fase 5.
- Dua aliran dana tidak pernah digabung; transaksi baru hanya boleh memilih stream `status: 'active'` (legacy-52jt unreconciled tidak menerima transaksi sampai rekonsiliasi — keputusan user #1).
- Nomor kuitansi kanonik (keputusan user #2): `{SEQ:000}/{receiptSchoolCode}/BPOPP/{BBJ|BM}/{MONTH_ROMAN I..XII}/{YEAR}` — SEQ global per tahun anggaran, tidak berulang, tidak dipakai ulang; sufiks bulan romawi mengikuti TANGGAL kuitansi; tahun = tahun tanggal kuitansi.
- Triwulan kalender (keputusan #6); tidak ada logika semester-genap.
- Rupiah tanpa desimal; UI & dokumen berbahasa Indonesia; nomenklatur BPOPP.
- Data browser lama harus tetap termuat: `AppData` baru diisi lewat backfill `{...demo, ...parsed}` (pola `store.ts`); key masters tidak disentuh.
- `tsc` strict: `noUnusedLocals`/`noUnusedParameters` aktif — tidak boleh ada import/variabel mati.
- Dev server smoke: `Start-Process cmd.exe '/c npx vite --port 5199 --strictPort' -WindowStyle Hidden` (background shell harness di-reap); origin `localhost:5199` sudah punya data 2026 + sesi Firebase.

## Keputusan desain yang mengikat task (turunan spec + celah yang ditutup)

1. **Field Transaction baru semuanya OPSIONAL** (backward-compatible): `streamId?`, `accountId?`, `transferKind?: 'normal'|'bank_to_cash'|'cash_to_bank'|'disbursement_in'`, `pairId?`, `periodMonth?` (1..12), `receiptId?`, `importSource?: string`. 27 transaksi impor 2026 tidak diubah datanya.
2. **Derivasi view-only** (bukan koreksi data): `txStreamId(tx) = tx.streamId ?? 'main'` (semua data lama = ledger utama BKU); `accountTypeFor(tx, accounts)`: `accountId` → resolve via masters; else `transferKind` leg — akun leg ditentukan `accountId` leg tsb; else `method === 'Tunai' → 'cash'`, selain itu `'bank'`.
3. **Counter nomor kuitansi persisten**: `AppData.receiptCounters: { year: number; lastSeq: number }[]`. SEQ berikutnya = `max(counter tahun itu, seq maksimum receipt yang ada) + 1`; counter di-upsert setiap kuitansi dibuat dan TIDAK pernah turun saat kuitansi dihapus → "nomor terbit tidak dipakai ulang" terpenuhi meski receipt dihapus.
4. **Komponen BBJ/BM otomatis + bisa di-override**: `componentForTransaction(tx, budgets)`: bila `budgetId` → item RKAS; kode belanja diawali `5.2.3` → `BM`, selain itu → `BBJ`; tanpa budgetId → heuristik teks kategori (`/modal|aset|peralatan|alat|mesin/i` → `BM`, selain itu `BBJ`). Wizard kuitansi menampilkan hasil derivasi sebagai pilihan awal; user boleh mengganti (radio). *Ini keputusan plan untuk celah spec — dikonfirmasi saat review plan.*
5. **Transfer = dua Transaction atomik**: satu aksi UI membuat kedua leg dengan `pairId` sama; arah `bank_to_cash`: leg bank `type:'expense'` + leg kas `type:'income'`; `cash_to_bank` terbalik. `method:'Transfer'`, `category:'Transfer Internal'`, `status:'posted'`, nominal & tanggal sama. NETO saldo total 0; hanya komposisi bank/kas yang berubah. Menghapus satu leg boleh (dengan konfirmasi peringatan leg yatim) — validasi R10 penuh di Fase 5.
6. **`disbursement_in`** sudah ada di tipe tetapi BELUM ada UI-nya di Fase 2 (alur terima dana formal menyusul; catat di laporan akhir).
7. **Saldo awal bank/kas di BKU**: `bankBalance` = Σ `openingBalance` akun bank (masters) + net transaksi bank; `cashBalance` = Σ `openingBalance` akun kas + `AppData.openingBalance` (perilaku lama: saldo awal pengaturan jatuh di sisi kas) + net transaksi kas. Data 2026 seed: semuanya 0 → tidak ada dampak terlihat.
8. **NO BUKTI di BKU** = nomor kuitansi tertaut (`tx.receiptId` → `Receipt.number`), fallback `tx.receiptNo`, fallback `''`.
9. **approverSnapshot kuitansi** diisi saat TANDAI TANDA TANGAN: snapshot pejabat aktif per peran dari masters (urutan prioritas: `terverifikasi` → `menunggu_sk` → tidak diambil): `{ role, name }[]` untuk kepala_sekolah + bendahara_bopp.
10. **Status kuitansi**: `draft → signed → settled` (linier; `settleDate ≥ date` divalidasi UI). Hapus boleh di status mana pun (confirm; counter tidak turun).
11. **Penerima (payerName) default** = vendor unik transaksi terpilih digabung `' & '`; bisa diedit di wizard. `providerName` = payerName; `providerOnBehalfOf` tidak diisi di Fase 2.
12. **Halaman baru `Kuitansi`** (nav sidebar, ikon `FileSignature`); `bottomNav` mobile tidak berubah.

## Review Focus

1. **Data legacy 2026 (27 tx tanpa streamId/accountId)** harus tetap mengalir ke BKU `main` sebagai kas dan Dashboard tidak berubah — dipatok test `txStreamId`/`accountTypeFor` (Task 2) + smoke Task 3/5.
2. **Nomor kuitansi tidak dipakai ulang** meski kuitansi ber-SEQ tertinggi dihapus — counter persisten; dipatok test `nextReceiptNumber` (Task 1) + smoke Task 4.
3. **Transfer tidak mengubah TOTAL saldo, hanya komposisi bank/kas**; leg yang dihapus terpisah harus tetap terlihat (bukan hilang diam-diam) — dipatok test `buildBku` (Task 2) + konfirmasi hapus leg (Task 3).
4. **Terbilang harus persis sama dengan nominal** pada nilai tepi (0, sepuluh/sebelas/seratus/seribu, 1 juta, 236.732.832) — dipatok test (Task 1).
5. **Browser lama tanpa key `receipts`/`receiptCounters`** harus tetap load tanpa crash (backfill) — dipatok test store (Task 1).

---

### Task 1: Tipe + `src/lib/receipts.ts` (terbilang, penomoran, draft kuitansi) + backfill store — TDD

**Files:**
- Modify: `src/types.ts` (perluas `Transaction`; tambah `Receipt`, `ReceiptLine`, `ReceiptNumberSegments`, `ReceiptApprover`; `AppData` + `receipts`, `receiptCounters`)
- Modify: `src/lib/store.ts` (`demo` + `receipts: []`, `receiptCounters: []`)
- Create: `src/lib/receipts.ts`
- Test: `src/lib/receipts.test.ts`, `src/lib/store.test.ts`

**Interfaces:**
- Consumes: `Masters`/`Account` (Fase 1), `BudgetItem` (existing), `uid`/`today` (`lib/format`).
- Produces (dipakai Task 2–5):
  - `rupiahTerbilang(n: number): string`
  - `monthRoman(n: number): string` (1..12; di luar rentang → lempar `RangeError`)
  - `componentForTransaction(tx: Pick<Transaction, 'category' | 'budgetId'>, budgets: BudgetItem[]): 'BBJ' | 'BM'`
  - `nextReceiptNumber(a: { receipts: Receipt[]; counters: { year: number; lastSeq: number }[]; year: number; date: string; component: 'BBJ' | 'BM'; schoolCode: string }): { number: string; segments: ReceiptNumberSegments }`
  - `draftReceipt(a: { txs: Transaction[]; budgets: BudgetItem[]; receipts: Receipt[]; counters: { year: number; lastSeq: number }[]; schoolCode: string; date?: string; component?: 'BBJ' | 'BM'; payerName?: string }): Receipt`
  - Tipe: `ReceiptNumberSegments = { seq: number; schoolCode: string; program: 'BPOPP'; component: 'BBJ' | 'BM'; monthRoman: string; year: number }`; `ReceiptApprover = { role: string; name: string }`; `Receipt = { id: string; number: string; numberSegments: ReceiptNumberSegments; component: 'BBJ' | 'BM'; categoryId?: string; amount: number; amountInWords: string; date: string; settleDate?: string; payerName: string; providerName: string; providerOnBehalfOf?: string; approverSnapshot?: ReceiptApprover[]; status: 'draft' | 'signed' | 'settled'; lines: ReceiptLine[]; importSource?: string }`; `ReceiptLine = { id: string; receiptId: string; description: string; qty: number; unit: string; unitPrice: number; subtotal: number; transactionId?: string }`.

- [ ] **Step 1: Tulis test yang GAGAL** — `src/lib/receipts.test.ts` (pola mock localStorage sama seperti `masters.test.ts` tidak diperlukan di sini; fungsi murni) + `src/lib/store.test.ts`:

```ts
// src/lib/receipts.test.ts
import { describe, it, expect } from 'vitest'
import { rupiahTerbilang, monthRoman, componentForTransaction, nextReceiptNumber, draftReceipt } from './receipts'
import type { Transaction, BudgetItem, Receipt } from '../types'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-12-01', type: 'expense', description: 'Uraian',
  category: 'Operasional', amount: 100000, method: 'Tunai', status: 'posted',
  createdAt: '', createdBy: 'u', ...o,
})
const budget = (o: Partial<BudgetItem> = {}): BudgetItem => ({
  id: 'b1', year: 2026, code: 'RKAS-001', component: 'c', description: 'd',
  volume: 1, unit: 'unit', unitPrice: 1, status: 'active', createdAt: '', ...o,
})
const rec = (seq: number, component: 'BBJ' | 'BM', month: string, year = 2026): Receipt => ({
  id: 'r' + seq, number: `${String(seq).padStart(3, '0')}/SMK-YPM14/BPOPP/${component}/${month}/${year}`,
  numberSegments: { seq, schoolCode: 'SMK-YPM14', program: 'BPOPP', component, monthRoman: month, year },
  component, amount: 0, amountInWords: '', date: `${year}-01-01`, payerName: '', providerName: '',
  status: 'draft', lines: [],
})

describe('rupiahTerbilang', () => {
  it('nilai tepi: nol, satuan, sepuluh, sebelas, seratus, seribu', () => {
    expect(rupiahTerbilang(0)).toBe('nol')
    expect(rupiahTerbilang(1)).toBe('satu')
    expect(rupiahTerbilang(10)).toBe('sepuluh')
    expect(rupiahTerbilang(11)).toBe('sebelas')
    expect(rupiahTerbilang(100)).toBe('seratus')
    expect(rupiahTerbilang(1000)).toBe('seribu')
  })
  it('gabungan ribuan/ratusan', () => {
    expect(rupiahTerbilang(1100)).toBe('seribu seratus')
    expect(rupiahTerbilang(21500)).toBe('dua puluh satu ribu lima ratus')
  })
  it('jutaan & miliaran', () => {
    expect(rupiahTerbilang(1000000)).toBe('satu juta')
    expect(rupiahTerbilang(1000000000)).toBe('satu miliar')
    expect(rupiahTerbilang(2000001)).toBe('dua juta satu')
  })
  it('angka nyata BKU 2026', () => {
    expect(rupiahTerbilang(236732832)).toBe('dua ratus tiga puluh enam juta tujuh ratus tiga puluh dua ribu delapan ratus tiga puluh dua')
    expect(rupiahTerbilang(52137588)).toBe('lima puluh dua juta seratus tiga puluh tujuh ribu lima ratus delapan puluh delapan')
  })
})

describe('monthRoman', () => {
  it('1..12 → I..XII', () => {
    expect([1, 4, 6, 9, 10, 12].map(monthRoman)).toEqual(['I', 'IV', 'VI', 'IX', 'X', 'XII'])
  })
  it('di luar 1..12 melempar', () => {
    expect(() => monthRoman(0)).toThrow(RangeError)
    expect(() => monthRoman(13)).toThrow(RangeError)
  })
})

describe('componentForTransaction', () => {
  it('kode belanja 5.2.3 (modal) → BM; 5.2.1/5.2.2 → BBJ', () => {
    expect(componentForTransaction(tx({ budgetId: 'b1' }), [budget({ id: 'b1', code: '5.2.3.2.8.0.1' })])).toBe('BM')
    expect(componentForTransaction(tx({ budgetId: 'b1' }), [budget({ id: 'b1', code: '5.2.2.2.7.0.1' })])).toBe('BBJ')
  })
  it('tanpa budgetId: heuristik kategori', () => {
    expect(componentForTransaction(tx({ category: 'Pengadaan Peralatan' }), [])).toBe('BM')
    expect(componentForTransaction(tx({ category: 'Belanja Bahan' }), [])).toBe('BBJ')
  })
})

describe('nextReceiptNumber', () => {
  it('kosong → 001 dengan segmen lengkap', () => {
    const r = nextReceiptNumber({ receipts: [], counters: [], year: 2026, date: '2026-12-05', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('001/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(r.segments).toEqual({ seq: 1, schoolCode: 'SMK-YPM14', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 })
  })
  it('SEQ global per tahun: lintas komponen & bulan', () => {
    const existing = [rec(1, 'BBJ', 'I'), rec(2, 'BM', 'I'), rec(3, 'BBJ', 'II')]
    const r = nextReceiptNumber({ receipts: existing, counters: [], year: 2026, date: '2026-03-10', component: 'BM', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('004/SMK-YPM14/BPOPP/BM/III/2026')
  })
  it('tahun berbeda mulai dari 001 lagi', () => {
    const existing = [rec(1, 'BBJ', 'I', 2025), rec(2, 'BBJ', 'II', 2025)]
    const r = nextReceiptNumber({ receipts: existing, counters: [], year: 2026, date: '2026-01-02', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('001/SMK-YPM14/BPOPP/BBJ/I/2026')
  })
  it('counter menang atas receipt: seq tertinggi dihapus → tidak dipakai ulang', () => {
    const r = nextReceiptNumber({ receipts: [], counters: [{ year: 2026, lastSeq: 5 }], year: 2026, date: '2026-06-01', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('006/SMK-YPM14/BPOPP/BBJ/VI/2026')
  })
  it('counter lebih kecil dari receipt yang ada → pakai max', () => {
    const r = nextReceiptNumber({ receipts: [rec(7, 'BBJ', 'III')], counters: [{ year: 2026, lastSeq: 2 }], year: 2026, date: '2026-06-01', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('008/SMK-YPM14/BPOPP/BBJ/VI/2026')
  })
})

describe('draftReceipt', () => {
  const txs = [tx({ id: 't1', amount: 150000, vendor: 'PT A', category: 'Belanja ATK' }), tx({ id: 't2', amount: 75000, vendor: 'PT A' }), tx({ id: 't3', amount: 25000, vendor: 'Toko B', category: 'Pengadaan Mebel' })]
  it('jumlah = Σ tx; baris per tx; terbilang cocok', () => {
    const r = draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' })
    expect(r.amount).toBe(250000)
    expect(r.amountInWords).toBe(rupiahTerbilang(250000))
    expect(r.lines).toHaveLength(3)
    expect(r.lines.map(l => l.subtotal)).toEqual([150000, 75000, 25000])
    expect(r.lines.every(l => l.transactionId)).toBe(true)
  })
  it('payerName default = vendor unik digabung " & "; bisa di-override', () => {
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' }).payerName).toBe('PT A & Toko B')
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14', payerName: 'Yayasan' }).payerName).toBe('Yayasan')
  })
  it('komponen default derivasi tx pertama; override menang', () => {
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' }).component).toBe('BBJ')
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14', component: 'BM' }).component).toBe('BM')
  })
  it('date default = today; nomor mengikuti date; status draft; id unik', () => {
    const r = draftReceipt({ txs, budgets: [], receipts: [rec(4, 'BBJ', 'XI')], counters: [], schoolCode: 'SMK-YPM14', date: '2026-12-20' })
    expect(r.date).toBe('2026-12-20')
    expect(r.numberSegments.monthRoman).toBe('XII')
    expect(r.number).toBe('005/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(r.status).toBe('draft')
    expect(r.id).toBeTruthy()
  })
  it('tx kosong → melempar', () => {
    expect(() => draftReceipt({ txs: [], budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' })).toThrow()
  })
})
```

```ts
// src/lib/store.test.ts
import { describe, it, expect, beforeEach } from 'vitest'
import { loadData, saveData } from './store'

const store: Record<string, string> = {}
;(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
beforeEach(() => { for (const k of Object.keys(store)) delete store[k] })

describe('backfill AppData Fase 2', () => {
  it('data lama tanpa receipts/receiptCounters → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.receipts).toEqual([])
    expect(d.receiptCounters).toEqual([])
  })
  it('round-trip save/load memertahankan receipts & counters', () => {
    const d = loadData()
    saveData({ ...d, receipts: [{ id: 'r1', number: '001/X', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 }, component: 'BBJ', amount: 1, amountInWords: 'satu', date: '2026-01-01', payerName: '', providerName: '', status: 'draft', lines: [] }], receiptCounters: [{ year: 2026, lastSeq: 9 }] })
    const back = loadData()
    expect(back.receipts).toHaveLength(1)
    expect(back.receiptCounters).toEqual([{ year: 2026, lastSeq: 9 }])
  })
})
```

- [ ] **Step 2: Jalankan test → GAGAL** — Run: `cmd /c "npx vitest run src/lib/receipts.test.ts src/lib/store.test.ts"` — Expected: FAIL (modul belum ada).
- [ ] **Step 3: Implementasi tipe + `receipts.ts` + store**:
  - `src/types.ts`: perluas `Transaction` dengan field opsional keputusan #1; tambah tipe `ReceiptNumberSegments`, `ReceiptApprover`, `ReceiptLine`, `Receipt` (bentuk persis seperti Interfaces di atas); `AppData` += `receipts: Receipt[]; receiptCounters: { year: number; lastSeq: number }[]`.
  - `src/lib/store.ts`: `demo` += `receipts: [], receiptCounters: []`.
  - `src/lib/receipts.ts`:
    - `rupiahTerbilang`: rekursif per grup 3 digit; aturan special: 100→`seratus…`, 1000→`seribu`, 11–19→`sebelas…sembilan belas`; skala `ribu/juta/miliar/triliun`; 0→`nol`; negatif→lempar `RangeError`.
    - `monthRoman`: tabel `[I,II,III,IV,V,VI,VII,VIII,IX,X,XI,XII]`; di luar 1..12 → `throw new RangeError`.
    - `componentForTransaction`: keputusan #4.
    - `nextReceiptNumber`: `seq = max(counter.lastSeq(tahun), ...receipts filter tahun → numberSegments.seq) + 1`; format `${String(seq).padStart(3,'0')}/...`; `monthRoman` dari `date.slice(5,7)`.
    - `draftReceipt`: validasi `txs` tidak kosong (lempar `Error`); amount = Σ; lines per tx (`qty:1, unit:'-', unitPrice=subtotal=tx.amount, transactionId:tx.id`); payerName default vendor unik `join(' & ')` (urut kemunculan, tanpa kosong); `providerName = payerName`; `number` via `nextReceiptNumber(year = tahun date)`; `amountInWords = rupiahTer(amount)`; `status:'draft'`; `id = uid()`.
- [ ] **Step 4: Jalankan test → HIJAU** — Run: `cmd /c "npx vitest run"` — Expected: PASS (18 + 13 lama + semua baru).
- [ ] **Step 5: GATE + commit**:
```
cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
git add src/types.ts src/lib/store.ts src/lib/receipts.ts src/lib/receipts.test.ts src/lib/store.test.ts
git commit -m "feat(fase2): tipe transaksi+/kuitansi + lib/receipts.ts (terbilang, SEQ global, draft) + backfill store + test"
```

---

### Task 2: `src/lib/ledger.ts` — view BKU otomatis + derivasi legacy — TDD

**Files:**
- Create: `src/lib/ledger.ts`
- Test: `src/lib/ledger.test.ts`

**Interfaces:**
- Consumes: `Transaction`, `Account`, `Receipt` (Task 1), `format.sum`.
- Produces (dipakai Task 3 & 5):
  - `txStreamId(tx: Transaction): string` — `tx.streamId ?? 'main'`
  - `accountTypeFor(tx: Transaction, accounts: Account[]): 'bank' | 'cash'` — keputusan #2
  - `type BkuLine = { date: string; noBukti: string; uraian: string; penerimaan: number; pengeluaran: number; saldo: number }`
  - `type BkuMonth = { month: number; canonical: string; rows: BkuLine[]; income: number; expense: number; saldoAwal: number; saldoAkhir: number }`
  - `type BkuView = { months: BkuMonth[]; bankBalance: number; cashBalance: number; totalBalance: number; openingBalance: number }`
  - `buildBku(a: { txs: Transaction[]; accounts: Account[]; receipts: Receipt[]; openingBalance: number; from?: string; to?: string; streamId?: string }): BkuView`

- [ ] **Step 1: Tulis test yang GAGAL** — `src/lib/ledger.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { txStreamId, accountTypeFor, buildBku } from './ledger'
import type { Transaction, Account, Receipt } from '../types'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-12-01', type: 'expense', description: 'Uraian',
  category: 'Operasional', amount: 100000, method: 'Tunai', status: 'posted',
  createdAt: '', createdBy: 'u', ...o,
})
const acc = (o: Partial<Account> = {}): Account => ({ id: 'a1', streamId: 'main', type: 'bank', name: 'Bank', openingBalance: 0, ...o })
const receiptNo = (n: string): Receipt => ({
  id: 'r1', number: n, numberSegments: { seq: 1, schoolCode: 'S', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 },
  component: 'BBJ', amount: 0, amountInWords: '', date: '2026-01-01', payerName: '', providerName: '', status: 'draft', lines: [],
})

describe('derivasi legacy', () => {
  it('txStreamId: tanpa streamId → main; eksplisit → sesuai', () => {
    expect(txStreamId(tx())).toBe('main')
    expect(txStreamId(tx({ streamId: 'legacy-52jt' }))).toBe('legacy-52jt')
  })
  it('accountTypeFor: accountId resolve; fallback method Tunai→cash, selain itu bank', () => {
    const accounts = [acc({ id: 'ab', type: 'bank' }), acc({ id: 'ak', type: 'cash' })]
    expect(accountTypeFor(tx({ accountId: 'ak' }), accounts)).toBe('cash')
    expect(accountTypeFor(tx({ accountId: 'ab' }), accounts)).toBe('bank')
    expect(accountTypeFor(tx({ method: 'Tunai' }), accounts)).toBe('cash')
    expect(accountTypeFor(tx({ method: 'Transfer' }), accounts)).toBe('bank')
    expect(accountTypeFor(tx({ accountId: 'tidak-ada' }), accounts)).toBe('cash') // fallback aman
  })
})

describe('buildBku', () => {
  const accounts = [acc({ id: 'ab', type: 'bank' }), acc({ id: 'ak', type: 'cash' })]
  it('bulan terpisah + rantai SALDO SEBELUMNYA', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-11-02', type: 'income', amount: 500000 }), tx({ id: '2', date: '2026-11-20', type: 'expense', amount: 200000 }), tx({ id: '3', date: '2026-12-05', type: 'expense', amount: 100000 })],
      accounts, receipts: [], openingBalance: 50000,
    })
    expect(v.months).toHaveLength(2)
    expect(v.months[0].saldoAwal).toBe(50000)   // openingBalance → sisi kas (keputusan #7)
    expect(v.months[0].saldoAkhir).toBe(350000)
    expect(v.months[1].saldoAwal).toBe(350000)  // rantai antar-bulan
    expect(v.months[1].saldoAkhir).toBe(250000)
    expect(v.totalBalance).toBe(250000)
  })
  it('transfer berpasangan: TOTAL saldo tak berubah, komposisi bank/kas bergeser', () => {
    const pair = 'p1'
    const v = buildBku({
      txs: [
        tx({ id: 'b', date: '2026-12-01', type: 'expense', amount: 1000000, method: 'Transfer', accountId: 'ab', transferKind: 'bank_to_cash', pairId: pair, category: 'Transfer Internal' }),
        tx({ id: 'k', date: '2026-12-01', type: 'income', amount: 1000000, method: 'Transfer', accountId: 'ak', transferKind: 'bank_to_cash', pairId: pair, category: 'Transfer Internal' }),
      ],
      accounts, receipts: [], openingBalance: 0,
    })
    expect(v.totalBalance).toBe(0)
    expect(v.bankBalance).toBe(-1000000)
    expect(v.cashBalance).toBe(1000000)
  })
  it('NO BUKTI: receiptId → nomor kuitansi; fallback receiptNo', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-12-01', receiptId: 'r1', receiptNo: 'LAMA' }), tx({ id: '2', date: '2026-12-02', receiptNo: 'BUK-9' })],
      accounts, receipts: [receiptNo('001/SMK-YPM14/BPOPP/BBJ/XII/2026')], openingBalance: 0,
    })
    expect(v.months[0].rows[0].noBukti).toBe('001/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(v.months[0].rows[1].noBukti).toBe('BUK-9')
  })
  it('hanya posted + filter stream + filter rentang tanggal', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-12-01', amount: 100 }), tx({ id: '2', date: '2026-12-02', amount: 200, status: 'void' }), tx({ id: '3', date: '2026-12-03', amount: 300, streamId: 'legacy-52jt' }), tx({ id: '4', date: '2027-01-01', amount: 400 })],
      accounts, receipts: [], openingBalance: 0, streamId: 'main', from: '2026-12-01', to: '2026-12-31',
    })
    expect(v.months[0].rows).toHaveLength(1)
    expect(v.totalBalance).toBe(100)
  })
  it('openingBalance akun bank masuk bankBalance; cash + AppData.openingBalance', () => {
    const v = buildBku({
      txs: [], accounts: [acc({ id: 'ab', type: 'bank', openingBalance: 7000 }), acc({ id: 'ak', type: 'cash', openingBalance: 3000 })],
      receipts: [], openingBalance: 500,
    })
    expect(v.bankBalance).toBe(7000)
    expect(v.cashBalance).toBe(3500) // 3000 akun + 500 pengaturan
    expect(v.totalBalance).toBe(10500)
  })
})
```

- [ ] **Step 2: Jalankan test → GAGAL** — Run: `cmd /c "npx vitest run src/lib/ledger.test.ts"` — Expected: FAIL.
- [ ] **Step 3: Implementasi `src/lib/ledger.ts`**:
  - `txStreamId`, `accountTypeFor` persis keputusan #2 (accountId tak dikenal → fallback `method` heuristic; `method === 'Tunai'` case-insensitive).
  - `buildBku`: filter `status==='posted'` + stream + `[from,to]` (inklusif, string compare YYYY-MM-DD aman); urut tanggal asc (stabil: id tie-break); kelompokkan per bulan tanggal; `canonical` nama bulan Indonesia (Januari..Desember — tabel lokal, jangan depend masters agar lib tetap murni & testable tanpa localStorage); per bulan: baris `noBukti/uraian/penerimaan/pengeluaran/saldo` berjalan; `saldoAwal` bulan pertama = `openingBalance` (kas) atau saldo bulan sebelumnya bila ada bulan sebelumnya dalam hasil; `income/expense` per bulan = Σ; `bankBalance/cashBalance` = Σ openingBalance akun (keputusan #7) + net posted per tipe akun (semua tx dalam rentang, bukan hanya bulan Berkas — komposisi global).
  - CATATAN implementasi: `saldoAwal` bulan pertama mengikuti keputusan #7 → mulai dari `openingBalance` (sisi kas). Bila bulan aktif pertama bukan bulan pertama tahun, baris "SALDO SEBELUMNYA" tetap = saldo kumulatif s.d. bulan itu (rantai dari openingBalance + aktivitas bulan-bulan sebelumnya dalam hasil).
- [ ] **Step 4: Jalankan test → HIJAU** — Run: `cmd /c "npx vitest run"` — Expected: PASS.
- [ ] **Step 5: GATE + commit**:
```
cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
git add src/lib/ledger.ts src/lib/ledger.test.ts
git commit -m "feat(fase2): lib/ledger.ts — view BKU otomatis (bulan, saldo sebelumnya, bank/kas/total, NO BUKTI) + derivasi legacy + test"
```

---

### Task 3: Transaksi+ — akun, stream, periode honor, transfer berpasangan (UI)

**Files:**
- Modify: `src/components/EntityModal.tsx` (form Transaksi: + Stream, + Akun, + Bulan honor; props += `streams: FundingStream[]`, `accounts: Account[]`)
- Modify: `src/App.tsx` (`addTx`/`saveEdit` field baru; aksi transfer: modal + `addTransfer`; props baru ke TransaksiPage; helpers `activeStreams`, `accountsForStream`)
- Modify: `src/pages/TransaksiPage.tsx` (tombol "Transfer Bank ↔ Kas" + props)
- Modify: `src/components/TxTable.tsx` (badge transfer + nomor kuitansi tertaut di sub-cell; prop opsional `receiptNumberFor?: (t: Transaction) => string`)
- Props yang perlu diterima App dari masters: `masters` (sudah ada state Fase 1).

**Interfaces:**
- Consumes: `Masters` (Fase 1), `Transaction` perluasan (Task 1), `mutate` audit (existing), `rupiahInput/uid/today/idr`.
- Produces: `addTransfer(input: { date: string; amount: number; direction: 'bank_to_cash' | 'cash_to_bank'; streamId: string; description: string }): void` (dipakai internal App; tidak diekspor); TxTable prop `receiptNumberFor`.

**Aturan UI (binding):**
- Form Transaksi tambah: **Stream** (select `masters.streams.filter(s => s.status === 'active')`; default `'main'`; saat EDIT: nilai existing ditampilkan, opsi hanya active — tx legacy tanpa streamId tampil sebagai `main`), **Akun** (select akun milik stream terpilih; default: `method 'Tunai'` → akun kas stream itu, selain itu akun bank; user bisa ganti), **Bulan honor** (`periodMonth`: select 1..12 dengan nama bulan Indonesia, opsional, label "Bulan pembayaran (honorarium, opsional)").
- `addTx` & `saveEdit` menyimpan `streamId`, `accountId`, `periodMonth` (numeric|undefined). Field lain tidak berubah.
- Tombol **Transfer Bank ↔ Kas** di header TransaksiPage (canEdit) membuka modal App: Tanggal (default today), Nominal (rupiahInput, > 0), Arah (select: `Bank → Kas` = `bank_to_cash`; `Kas → Bank` = `cash_to_bank`), Stream (active only, default main), Uraian (default `Transfer internal {arah}`). Simpan → **satu aksi audit** `CREATE/transaction` detail `Transfer ${direction} ${idr(amount)} — 2 leg (pasangan ${pairId.slice(0, 8)}…)`; kedua leg: `pairId` sama, `transferKind = direction`, `method: 'Transfer'`, `category: 'Transfer Internal'`, `status: 'posted'`, leg keluar `type: 'expense'` + `accountId` akun bank, leg masuk `type: 'income'` + `accountId` akun kas (arah terbalik untuk `cash_to_bank`).
- Hapus tx ber-`pairId`: confirm tambahan "Ini salah satu leg transfer — leg pasangannya tetap tercatat." (tanpa auto-hapus leg lain).
- TxTable: sub-cell uraian menampilkan `vendor` bila ada, lalu nomor kuitansi tertaut (`receiptNumberFor(t)`); badge kecil `B→K`/`K→B` di samping jenis untuk tx transfer (pill netral).
- **Bersihkan artefak smoke Fase 1 di browser in-app SEBELUM smoke task ini**: buka `localhost:5199`, jalankan evaluate yang memfilter `audit` di key `simbopp-ypm-data-v1` — hapus entri yang `detail`/`entity` memuat `SMOKE`, `Uji Smoke`, atau `official` dengan nama uji (hanya browser test; data user tidak tersentuh). Catat di ledger.

- [ ] **Step 1: Implementasi UI** (sesuai aturan binding di atas; tidak ada logika baru di luar itu).
- [ ] **Step 2: GATE** — Expected hijau (tsc strict: semua props baru dipakai).
- [ ] **Step 3: Smoke browser** (`localhost:5199`, Start-Process pola):
  - (a) Bersihkan artefak smoke Fase 1 (lihat di atas) — verifikasi Audit Trail bersih dari entri uji.
  - (b) Tambah transaksi dengan akun+stream → tampil di daftar, BKU tetap konsisten.
  - (c) Transfer Bank → Kas Rp1.000.000 → dua baris ber-`pairId` muncul; Dashboard saldo TOTAL tidak berubah; (cek via evaluate: `simbopp-ypm-data-v1` → dua tx pairId sama).
  - (d) Edit transaksi legacy 2026 (tanpa streamId) → simpan → tetap tampil normal (backfill view `main`/kas).
  - (e) Hapus satu leg transfer → konfirmasi peringatan muncul; leg lain tetap ada.
  - (f) Pulihkan data smoke (snapshot key sebelum/sesudah seperti pola Task 3 Fase 1) ATAU biarkan data uji nyata bila user sudah memakai app ini — **keputusan: gunakan snapshot & pulihkan** (browser ini masih test profile).
  - (g) 0 console error (filter noise WebSocket/HMR).
- [ ] **Step 4: Commit**:
```
git add src/components/EntityModal.tsx src/App.tsx src/pages/TransaksiPage.tsx src/components/TxTable.tsx
git commit -m "feat(fase2): transaksi+ (akun, stream, periode honor) + transfer berpasangan dua leg + audit"
```

---

### Task 4: Halaman Kuitansi — daftar, wizard draft, tanda tangan, lunas (UI)

**Files:**
- Create: `src/pages/KuitansiPage.tsx`
- Modify: `src/types.ts` (`Page` += `'Kuitansi'`)
- Modify: `src/components/nav.tsx` (entri `{ name: 'Kuitansi', icon: FileSignature }` setelah Transaksi; bottomNav tidak berubah)
- Modify: `src/App.tsx` (`case 'Kuitansi'`; helper `saveReceipt(next: Receipt, action, detail)` = mutate AppData.receipts + upsert `receiptCounters` + audit; helper `approverSnapshotNow()` = snapshot pejabat per keputusan #9)

**Interfaces:**
- Consumes: `draftReceipt`, `nextReceiptNumber`, `rupiahTerbilang` (Task 1); `buildBku` tidak dipakai di sini; `mutate` audit; `Masters` (snapshot pejabat); transaksi posted (Task 3).
- Produces (dipakai Task 5 & Fase 4): bentuk `Receipt` final tersimpan; `receiptCounters` konsisten.

**Aturan UI (binding):**
- **Daftar**: tabel Nomor · Tanggal · Komponen (pill BBJ/BM) · Terima dari · Jumlah · Status (pill: draft=netral, signed=green, settled=biru/hijau tua) · jml baris/transaksi · Aksi (detail, hapus). Tombol **Buat kuitansi** (canEdit). SearchBox nomor/penerima.
- **Wizard (modal)**: kiri = checkbox transaksi posted tahun berjalan yang `receiptId` belum terisi (kolom tanggal/uraian/nominal); kanan/pratinjau = Tanggal (default today), Komponen (radio BBJ/BM — default derivasi `componentForTransaction(tx pertama, budgets)`, bisa diubah), Terima dari (default vendor unik, bisa diedit), ringkasan otomatis: Jumlah (live Σ terpilih), Terbilang (live), Nomor (live pratinjau `nextReceiptNumber` — read-only, diberi label "akan terbit saat disimpan"). Validasi: ≥1 tx; nominal > 0. Simpan → `draftReceipt` + upsert counter (`lastSeq = max(lama, seq baru)`) + set `receiptId` semua tx terpilih + audit `CREATE/receipt` detail `Kuitansi {number} · {payerName} · {idr(amount)}`.
- **Detail (modal)**: nomor + status pill; tabel baris (uraian, qty×harga=subtotal); Jumlah + Terbilang; blok penandatangan; tx tertaut (link ke Transaksi via uraian). Aksi berurutan: **Tandai ditandatangani** (draft→signed; `approverSnapshot` = snapshotnow; audit UPDATE), **Tandai lunas** (signed→settled; input tanggal lunas default today, validasi `settleDate ≥ date` else alert; audit UPDATE), **Hapus** (confirm; status apa pun; counter TIDAK turun; `receiptId` tx terkait dikosongkan; audit DELETE).
- `providerName = payerName`; `categoryId`: cari di `masters.categories` yang `canonicalCode` cocok awalan kategori tx pertama → id; tanpa kecocokan → `undefined`.

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser**:
  - (a) Buat kuitansi dari 2 tx → nomor `001/SMK-YPM14/BPOPP/{BBJ|BM}/XII/2026` (bulan sesuai tanggal hari ini), terbilang = jumlah, baris 2.
  - (b) Tanda tangan → snapshot kepala+bendahara tercatat; lunas → status settled.
  - (c) Tx terkait: `receiptId` terisi; BKU NO BUKTI menampilkan nomor (cek data via evaluate).
  - (d) Hapus kuitansi → buat lagi → nomor `002/...` (counter tidak reuse 001).
  - (e) Snapshot & pulihkan data smoke; 0 console error.
- [ ] **Step 4: Commit**:
```
git add src/pages/KuitansiPage.tsx src/types.ts src/components/nav.tsx src/App.tsx
git commit -m "feat(fase2): halaman Kuitansi — wizard draft auto-nomor+terbilang, tanda tangan (snapshot), lunas, hapus + audit"
```

---

### Task 5: Halaman BKU — view otomatis per bulan (bank/kas/total)

**Files:**
- Modify: `src/pages/BkuPage.tsx` (render ulang: seksi per bulan + NO BUKTI + footer bank/kas/total; ekspor CSV/PDF/XLSX diperbarui — fungsi ekspor `exports.ts` tidak diubah signature-nya)
- Modify: `src/App.tsx` (hitung `bkuView = buildBku({...})` via `useMemo`; ganti props `sort` → `view`; **lepas call `useSortable` `bkuSort`** — satu-satunya pengecualian aturan "jangan hapus fungsi", disetujui desain §8.5; `buildBkuRows` di exports.ts TETAP ter-ekspor & test-nya tetap lolos)

**Interfaces:**
- Consumes: `buildBku` + tipe `BkuView/BkuMonth/BkuLine` (Task 2); `Receipt` (Task 1/4) untuk lookup NO BUKTI (sudah di dalam buildBku); `PeriodFilter` (existing).
- Produces: tidak ada konsumen baru (Fase 4 mungkin memakai `buildBku` untuk generator BKU — itu tugas Fase 4, bukan di sini).

**Aturan UI (binding):**
- Seksi per bulan (urut kronologis): heading `JANUARI 2026` (nama kapital + tahun); baris pertama tiap seksi = **SALDO SEBELUMNYA** (nilai `saldoAwal`, tanpa tanggal/uraian); kolom: TGL TRANSAKSI · NO BUKTI · URAIAN · PENERIMAAN · PENGELUARAN · SALDO.
- Footer (kotak, pola `balance-box`): **Saldo Bank · Saldo Kas · Saldo Total** (tiga nilai, Rupiah tanpa desimal).
- Pertahankan: PeriodFilter, Empty state, tombol CSV/PDF/XLSX. Ekspor = flatten: per bulan menyertakan baris header `['', '— JANUARI 2026 —', ...]`? TIDAK — ekspor tetap datar dengan kolom baru: `Tanggal, No Bukti, Uraian, Penerimaan, Pengeluaran, Saldo` + baris `SALDO SEBELUMNYA` per bulan sebagai baris ber-tanggal kosong (pola sama dengan tampilan). PDF/XLSX memakai `pdfMeta` yang ada.
- Sort dilepas: BKU adalah buku besar — urutan selalu kronologis (keputusan desain; disebut di laporan akhir).

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau (pastikan tidak ada variabel mati: `bkuSort` dihapus bersih, `buildBkuRows` tetap ter-ekspor di exports.ts).
- [ ] **Step 3: Smoke browser**:
  - (a) BKU menampilkan seksi per bulan dengan SALDO SEBELUMNYA + rantai benar (cek manual 2 bulan); NO BUKTI menampilkan nomor kuitansi utk tx tertaut (buat dulu 1 kuitansi via halaman Kuitansi bila perlu).
  - (b) Footer bank/kas/total untuk data 2026: total = saldo Dashboard (Rp 0 utk seed; bank 0; kas 0) — konsisten dengan `balance()`.
  - (c) Transfer dari Task 3 (bila masih ada di snapshot) tidak mengubah total, menggeser bank/kas.
  - (d) Ekspor CSV/XLSX menghasilkan file (cek unduhan/evaluate `exportCsv` tidak melempar).
  - (e) Dashboard & halaman lain tidak berubah; 0 console error; pulihkan snapshot.
- [ ] **Step 4: Commit**:
```
git add src/pages/BkuPage.tsx src/App.tsx
git commit -m "feat(fase2): BKU view otomatis per bulan — saldo sebelumnya, NO BUKTI, saldo bank/kas/total"
```

---

### Task 6: Dokumentasi + merge + push + verifikasi CI/live

**Files:**
- Modify: `PRODUCT.md` (capabilities: "11 halaman" → **"12 halaman"** + sebut Kuitansi; batasan teknis: sebut `receiptCounters`/nomor kanonik sekilas)
- Modify: `README.md` (struktur `src/`: += `pages/KuitansiPage.tsx`, `lib/receipts.ts`, `lib/ledger.ts`)
- (Perbaikan nama key docs `simbopp-ypm-data-v1` sudah ter-commit terpisah sebelum Fase 2 mulai.)

- [ ] **Step 1: Update dokumen + commit** (SEBELUM merge):
```
git add README.md PRODUCT.md
git commit -m "docs(fase2): 12 halaman + struktur kuitansi/ledger"
```
- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — skill `finishing-a-development-branch`: merge ke `main` lokal (preferensi user), push `main` → GitHub Actions auto-deploy (gerbang CI = safety net kedua).
- [ ] **Step 4: Verifikasi live** — tunggu ~3–5 menit; `https://simbpopp-ypm.web.app`: bundle hash baru (beda dari `index-BbjODjcd.js`), marker bundle (`rupiahTerbilang`/`Kuitansi`/`simbopp-ypm-data-v1`), 0 console error; GitHub API `actions/runs?head_sha=<merge sha>` → `success`.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan Fase 2, keputusan desain yang binding (khususnya #4 derivasi BBJ/BM & #7 saldo awal bank/kas — minta konfirmasi), langkah berikutnya (Fase 3 RPK/BAPK; fitur `disbursement_in` belum ber-UI).

---

## Setelah task 6

- Catat hasil di ledger plan ini (`.superpowers/sdd/2026-12-19-bpopp-fase2-transaksi-kuitansi-bku/progress.md`) — dibuat saat eksekusi.
- Keputusan produk yang MASIH menunggu user (tidak blocker Fase 2): filter periode Laporan; fitur lupa sandi; kebijakan register.
- Fase 3 (RPK & BAPK: `CashClosing`/`CashInspection`, rantai penutupan) adalah plan berikutnya — design doc bagian 9.