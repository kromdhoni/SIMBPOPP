import type { Transaction, Account, Receipt } from '../types'

/* ==========================================================================
   FASE 2 — LEDGER / BUKU KAS (murni, tanpa UI/localStorage)
   BKU = view atas Transaction posted (design doc bagian 3.3 & 8.5):
   seksi per bulan + baris SALDO SEBELUMNYA + footer saldo bank/kas/total.
   Derivasi legacy (keputusan #2 plan): data lama tanpa streamId/accountId
   tetap mengalir — view-only, TIDAK menulis ulang data.
   ========================================================================== */

/** Stream sebuah transaksi; data lama (tanpa streamId) = ledger utama 'main'. */
export const txStreamId = (tx: Transaction): string => tx.streamId ?? 'main'

/**
 * Tipe akun sebuah transaksi untuk komposisi bank/kas:
 * accountId → resolve via masters; accountId tak dikenal / kosong →
 * fallback method: 'Tunai' → kas, selain itu bank.
 */
export function accountTypeFor(tx: Transaction, accounts: Account[]): 'bank' | 'cash' {
  if (tx.accountId) {
    const a = accounts.find(x => x.id === tx.accountId)
    if (a) return a.type
  }
  return (tx.method || '').trim().toLowerCase() === 'tunai' ? 'cash' : 'bank'
}

export const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export type BkuLine = { date: string; noBukti: string; uraian: string; penerimaan: number; pengeluaran: number; saldo: number }
export type BkuMonth = { month: number; canonical: string; rows: BkuLine[]; income: number; expense: number; saldoAwal: number; saldoAkhir: number }
export type BkuView = { months: BkuMonth[]; bankBalance: number; cashBalance: number; totalBalance: number; openingBalance: number }

/**
 * View BKU otomatis: hanya posted, satu stream, rentang tanggal opsional.
 * - months: kronologis; saldoAwal bulan pertama = openingBalance (keputusan #7:
 *   sisi kas), bulan berikutnya = saldoAkhir bulan sebelumnya (rantai).
 * - bankBalance/cashBalance: openingBalance per akun (masters, stream sama) +
 *   net transaksi dalam rentang; AppData.openingBalance jatuh di sisi kas.
 * - Transfer berpasangan (pairId) nets nol pada TOTAL, menggeser komposisi.
 */
export function buildBku(a: {
  txs: Transaction[]; accounts: Account[]; receipts: Receipt[]; openingBalance: number
  from?: string; to?: string; streamId?: string
}): BkuView {
  const stream = a.streamId ?? 'main'
  const filtered = a.txs
    .filter(t => t.status === 'posted')
    .filter(t => txStreamId(t) === stream)
    .filter(t => (!a.from || t.date >= a.from) && (!a.to || t.date <= a.to))
    .sort((x, y) => (x.date === y.date ? x.id.localeCompare(y.id) : x.date.localeCompare(y.date)))

  const receiptNumber = (t: Transaction): string =>
    (t.receiptId ? a.receipts.find(r => r.id === t.receiptId)?.number : undefined) ?? t.receiptNo ?? ''

  // Komposisi global dalam rentang (keputusan #7).
  let bankBalance = a.accounts.filter(x => x.type === 'bank' && x.streamId === stream).reduce((s, x) => s + x.openingBalance, 0)
  let cashBalance = a.accounts.filter(x => x.type === 'cash' && x.streamId === stream).reduce((s, x) => s + x.openingBalance, 0) + a.openingBalance
  for (const t of filtered) {
    const sign = t.type === 'income' ? 1 : -1
    if (accountTypeFor(t, a.accounts) === 'bank') bankBalance += sign * t.amount
    else cashBalance += sign * t.amount
  }

  // Kelompokkan per bulan (YYYY-MM), urut kronologis.
  const byMonth = new Map<string, Transaction[]>()
  for (const t of filtered) {
    const key = t.date.slice(0, 7)
    const list = byMonth.get(key)
    if (list) list.push(t)
    else byMonth.set(key, [t])
  }

  const months: BkuMonth[] = []
  let saldoAwal = a.openingBalance
  for (const key of [...byMonth.keys()].sort()) {
    const list = byMonth.get(key)!
    const month = Number(key.slice(5, 7))
    const rows: BkuLine[] = []
    let income = 0
    let expense = 0
    let saldo = saldoAwal
    for (const t of list) {
      const penerimaan = t.type === 'income' ? t.amount : 0
      const pengeluaran = t.type === 'expense' ? t.amount : 0
      income += penerimaan
      expense += pengeluaran
      saldo += penerimaan - pengeluaran
      rows.push({ date: t.date, noBukti: receiptNumber(t), uraian: t.description, penerimaan, pengeluaran, saldo })
    }
    months.push({ month, canonical: MONTH_NAMES[month - 1], rows, income, expense, saldoAwal, saldoAkhir: saldo })
    saldoAwal = saldo
  }

  return { months, bankBalance, cashBalance, totalBalance: bankBalance + cashBalance, openingBalance: a.openingBalance }
}