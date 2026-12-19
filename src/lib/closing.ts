import type { Transaction, Account, Decree, CashClosing, PaperDenom } from '../types'
import { numberToWords } from './receipts'
import { MONTH_NAMES, txStreamId } from './ledger'

/* ==========================================================================
   FASE 3 — RPK (registrasi penutupan kas) & BAPK (berita acara pemeriksaan
   kas). Logika murni; rumus dipertahankan dari dokumen sumber (§2.5/§2.6):
   - RPK: c = a − b (saldo bulan berjalan); TOTAL = kertas + (logam+bank+muka+pajak);
     Perbedaan = TOTAL − (Saldo Kas + Saldo Bank).
   - BAPK: e = a+b+c+d; g = e − f; f dari ledger (saldo kumulatif akhir bulan).
   ========================================================================== */

/** Pecahan uang RPK (§4): baris 1.000 ikut semua bulan (memperbaiki template lama yang tidak seragam). */
export const DENOMS = [100000, 50000, 20000, 10000, 5000, 2000, 1000]

/** Nama hari index getDay() (0 = Minggu). */
export const CASH_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** Jumlah nilai uang kertas: Σ pecahan × lembar. */
export function paperTotal(paper: PaperDenom[]): number {
  return paper.reduce((s, p) => s + p.denom * Math.max(0, Math.floor(p.count || 0)), 0)
}

/**
 * Total & selisih penutupan (keputusan #1 plan Fase 3):
 * subTotal = logam + bank + muka + pajak; total = kertas + subTotal;
 * difference = total − (saldo kas + saldo bank). Selisih ≠ 0 WAJIB penjelasan (UI).
 */
export function closingTotals(b: {
  paper: PaperDenom[]; coins: number; bankBalance: number; activityAdvance: number; taxUnpaid: number; cashBalance: number
}): { paperTotal: number; subTotal: number; total: number; difference: number } {
  const pt = paperTotal(b.paper)
  const st = (b.coins || 0) + (b.bankBalance || 0) + (b.activityAdvance || 0) + (b.taxUnpaid || 0)
  const total = pt + st
  const difference = total - ((b.cashBalance || 0) + (b.bankBalance || 0))
  return { paperTotal: pt, subTotal: st, total, difference }
}

/**
 * Saldo kumulatif (bank+kas+opening) sampai akhir bulan `month` tahun `year` —
 * sumber field f "Saldo Menurut BKU" pada BAPK. Hanya posted, stream sama.
 */
export function balanceAtMonthEnd(a: {
  txs: Transaction[]; accounts: Account[]; openingBalance: number; streamId?: string; year: number; month: number
}): number {
  const stream = a.streamId ?? 'main'
  const ym = `${a.year}-${String(a.month).padStart(2, '0')}`
  let total = a.openingBalance
  total += a.accounts.filter(x => x.streamId === stream).reduce((s, x) => s + x.openingBalance, 0)
  for (const t of a.txs) {
    if (t.status !== 'posted') continue
    if (txStreamId(t) !== stream) continue
    if (t.date.slice(0, 7) > ym) continue
    total += t.type === 'income' ? t.amount : -t.amount
  }
  return total
}

/** Rantai penutupan: closingDate penutupan bulan sebelumnya (tahun & stream sama); undefined bila tidak ada. */
export function previousClosingDate(closings: CashClosing[], year: number, month: number): string | undefined {
  const prev = closings
    .filter(c => c.year === year && c.streamId === 'main' && c.month < month)
    .map(c => c.month)
  if (!prev.length) return undefined
  const maxMonth = Math.max(...prev)
  return closings.find(c => c.year === year && c.streamId === 'main' && c.month === maxMonth)?.closingDate
}

/**
 * SK otomatis per tanggal dokumen (§3.1 Decree):
 * - inspection: pemeriksaan_kas dengan date ≤ tanggal (terbaru);
 * - treasurer: pengangkatan_bendahara yang validFrom ≤ tanggal ≤ validTo (kosong = terbuka).
 * Tidak memblokir bila tidak ada (BAPK sebelum SK = anomali R14, Fase 5) — UI memberi peringatan.
 */
export function pickDecrees(decrees: Decree[], date: string): { inspection?: Decree; treasurer?: Decree } {
  const inspection = decrees
    .filter(d => d.kind === 'pemeriksaan_kas' && d.date && d.date <= date)
    .sort((x, y) => (y.date || '').localeCompare(x.date || ''))[0]
  const treasurer = decrees.find(d =>
    d.kind === 'pengangkatan_bendahara' &&
    (!d.validFrom || d.validFrom <= date) &&
    (!d.validTo || d.validTo >= date))
  return { inspection, treasurer }
}

/* Kapital per kata: "tiga puluh" → "Tiga Puluh" (format terpilang dokumen BAPK). */
const kapital = (s: string) => s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')

/**
 * Narasi BAPK otomatis dari tanggal pemeriksaan (keputusan #5 plan Fase 3).
 * Hari dari kalender NYATA (parse lokal T00:00:00 agar bebas timezone) —
 * kelas R11: dokumen lama salah menulis "Selasa Tanggal Tiga Puluh Bulan Maret"
 * padahal 30 Maret 2026 = Senin.
 */
export function bapkNarrative(date: string): string {
  const d = new Date(date + 'T00:00:00')
  if (Number.isNaN(d.getTime())) throw new RangeError('bapkNarrative: tanggal tidak valid')
  const hari = CASH_DAYS[d.getDay()]
  const tanggal = kapital(numberToWords(d.getDate()))
  const bulan = MONTH_NAMES[d.getMonth()]
  const tahun = kapital(numberToWords(d.getFullYear()))
  return `Pada hari ini ${hari}, Tanggal ${tanggal} Bulan ${bulan} Tahun ${tahun} yang bertanda tangan di bawah ini:`
}