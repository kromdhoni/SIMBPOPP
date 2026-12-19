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
      txs: [tx({ id: '1', amount: 500, type: 'income' }), tx({ id: '2', amount: 700, status: 'void' }), tx({ id: '3', amount: 900, streamId: 'legacy-52jt' })],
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