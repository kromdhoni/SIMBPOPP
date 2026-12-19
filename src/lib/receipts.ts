import type { Transaction, BudgetItem, Receipt, ReceiptLine, ReceiptNumberSegments } from '../types'
import { uid, today } from './format'

/* ==========================================================================
   FASE 2 — LOGIKA KUITANSI (murni, tanpa UI/localStorage)
   Nomor kanonik (keputusan user #2, design doc bagian 4):
     {SEQ:000}/{schoolCode}/BPOPP/{BBJ|BM}/{MONTH_ROMAN I..XII}/{YEAR}
   SEQ global per tahun anggaran; counter persisten di AppData.receiptCounters
   agar nomor terbit TIDAK dipakai ulang meski kuitansi dihapus.
   ========================================================================== */

const UNITS = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan']
const TENS = ['', '', 'dua puluh', 'tiga puluh', 'empat puluh', 'lima puluh', 'enam puluh', 'tujuh puluh', 'delapan puluh', 'sembilan puluh']
// Indeks = angka (11..19); indeks 0..10 tidak dipakai (rest<10 & 10 ditangani terpisah).
const TEENS = ['', '', '', '', '', '', '', '', '', '', '', 'sebelas', 'dua belas', 'tiga belas', 'empat belas', 'lima belas', 'enam belas', 'tujuh belas', 'delapan belas', 'sembilan belas']
const SCALES: { value: number; name: string }[] = [
  { value: 1e12, name: 'triliun' },
  { value: 1e9, name: 'miliar' },
  { value: 1e6, name: 'juta' },
  { value: 1e3, name: 'ribu' },
]

/* 1..999 → kata; aturan special: seratus (bukan satu ratus), seribu (bukan satu ribu),
   11..19 → BELAS. */
function below1000(n: number): string {
  const parts: string[] = []
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  if (hundreds > 0) parts.push(hundreds === 1 ? 'seratus' : UNITS[hundreds] + ' ratus')
  if (rest > 0) {
    if (rest < 10) parts.push(UNITS[rest])
    else if (rest === 10) parts.push('sepuluh')
    else if (rest < 20) parts.push(TEENS[rest])
    else {
      parts.push(TENS[Math.floor(rest / 10)])
      if (rest % 10 > 0) parts.push(UNITS[rest % 10])
    }
  }
  return parts.join(' ')
}

/**
 * Bilangan bulat ≥ 0 → kata Indonesia (dipakai terbilang Rupiah & tanggal/narasi BAPK).
 * 0 → "nol"; negatif/non-integer → RangeError.
 */
export function numberToWords(n: number): string {
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw new RangeError('numberToWords: bilangan bulat diperlukan')
  if (n < 0) throw new RangeError('numberToWords: negatif tidak valid')
  if (n === 0) return 'nol'
  const parts: string[] = []
  let rest = n
  for (const scale of SCALES) {
    const count = Math.floor(rest / scale.value)
    if (count > 0) {
      // 1×ribu = "seribu" (bukan "satu ribu"); skala lain tetap "satu juta/miliar/triliun".
      if (scale.name === 'ribu' && count === 1) parts.push('seribu')
      else parts.push(below1000(count) + ' ' + scale.name)
      rest %= scale.value
    }
  }
  if (rest > 0) parts.push(below1000(rest))
  return parts.join(' ')
}

/** Nominal Rupiah (integer ≥ 0) → terbilang Indonesia, mis. 236732832 → "dua ratus tiga puluh enam juta ...". */
export function rupiahTerbilang(n: number): string {
  return numberToWords(n)
}

const ROMANS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

/** 1..12 → romawi I..XII; di luar rentang → RangeError. */
export function monthRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 12) throw new RangeError('monthRoman: bulan harus 1..12')
  return ROMANS[n - 1]
}

/**
 * Komponen pembiayaan kuitansi (keputusan #4 plan Fase 2 — disetujui user):
 * item RKAS terhubung → kode belanja 5.2.3.* (modal) = BM, selain itu = BBJ;
 * tanpa item RKAS → heuristik teks kategori (modal/aset/peralatan/alat/mesin = BM).
 * Wizard UI selalu menampilkan hasil ini sebagai pilihan awal; user boleh mengganti.
 */
export function componentForTransaction(tx: Pick<Transaction, 'category' | 'budgetId'>, budgets: BudgetItem[]): 'BBJ' | 'BM' {
  if (tx.budgetId) {
    const b = budgets.find(x => x.id === tx.budgetId)
    if (b) return b.code.startsWith('5.2.3') ? 'BM' : 'BBJ'
  }
  return /modal|aset|peralatan|alat|mesin/i.test(tx.category) ? 'BM' : 'BBJ'
}

/**
 * Nomor kuitansi berikutnya: SEQ = max(counter tahun itu, seq maksimum receipt ada) + 1.
 * Counter persisten (AppData.receiptCounters) → nomor terbit tidak dipakai ulang
 * meski kuitansi ber-SEQ tertinggi dihapus.
 */
export function nextReceiptNumber(a: {
  receipts: Receipt[]; counters: { year: number; lastSeq: number }[]
  year: number; date: string; component: 'BBJ' | 'BM'; schoolCode: string
}): { number: string; segments: ReceiptNumberSegments } {
  const { receipts, counters, year, date, component, schoolCode } = a
  const roman = monthRoman(Number(date.slice(5, 7)))
  const counterSeq = counters.find(c => c.year === year)?.lastSeq ?? 0
  const maxReceiptSeq = receipts
    .filter(r => (r.numberSegments?.year ?? Number(r.number.slice(-4))) === year)
    .reduce((m, r) => Math.max(m, r.numberSegments?.seq ?? (Number(r.number.split('/')[0]) || 0)), 0)
  const seq = Math.max(counterSeq, maxReceiptSeq) + 1
  const segments: ReceiptNumberSegments = { seq, schoolCode, program: 'BPOPP', component, monthRoman: roman, year }
  const number = `${String(seq).padStart(3, '0')}/${schoolCode}/BPOPP/${component}/${roman}/${year}`
  return { number, segments }
}

/**
 * Draft kuitansi dari 1..n transaksi posted: jumlah = Σ, satu baris per tx,
 * terbilang otomatis, payerName default = vendor unik digabung " & ".
 * Nomor terbit memakai nextReceiptNumber (tahun = tahun tanggal kuitansi).
 */
export function draftReceipt(a: {
  txs: Transaction[]; budgets: BudgetItem[]; receipts: Receipt[]; counters: { year: number; lastSeq: number }[]
  schoolCode: string; date?: string; component?: 'BBJ' | 'BM'; payerName?: string
}): Receipt {
  if (!a.txs.length) throw new Error('draftReceipt: minimal satu transaksi.')
  const date = a.date || today()
  const year = Number(date.slice(0, 4))
  const component = a.component || componentForTransaction(a.txs[0], a.budgets)
  const amount = a.txs.reduce((s, t) => s + t.amount, 0)
  const vendors: string[] = []
  for (const t of a.txs) {
    const v = (t.vendor || '').trim()
    if (v && !vendors.includes(v)) vendors.push(v)
  }
  const payerName = a.payerName || vendors.join(' & ')
  const { number, segments } = nextReceiptNumber({ receipts: a.receipts, counters: a.counters, year, date, component, schoolCode: a.schoolCode })
  const id = uid()
  const lines: ReceiptLine[] = a.txs.map(t => ({
    id: uid(), receiptId: id, description: t.description,
    qty: 1, unit: '-', unitPrice: t.amount, subtotal: t.amount, transactionId: t.id,
  }))
  return {
    id, number, numberSegments: segments, component, amount,
    amountInWords: rupiahTerbilang(amount), date, payerName, providerName: payerName,
    status: 'draft', lines,
  }
}