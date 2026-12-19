import { describe, it, expect } from 'vitest'
import { runValidation, type ValidateCtx } from './finding'
import { bapkNarrative } from '../closing'
import type { AppData, Masters, CashClosing, CashInspection, Transaction, Decree, Official } from '../../types'
import type { BkuView } from '../ledger'

const closing = (o: Partial<CashClosing> = {}): CashClosing => ({
  id: o.id || 'c1', year: 2026, month: o.month ?? 6, streamId: 'main', closingDate: o.closingDate || '2026-06-30', closingOfficer: o.closingOfficer || 'Alfira Tri Emalia, S.Sos',
  receiptsTotal: 0, expensesTotal: 0, bkuBalance: 0, cashBalance: 0, paper: [], coins: 0,
  bankBalance: o.bankBalance ?? 0, activityAdvance: 0, taxUnpaid: 0, paperTotal: 0, subTotal: 0,
  total: o.total ?? 0, difference: o.difference ?? 0, status: 'signed', ...o,
})
const insp = (o: Partial<CashInspection> = {}): CashInspection => ({
  id: o.id || 'i1', year: 2026, month: o.month ?? 6, streamId: 'main', inspectionDate: o.inspectionDate || '2026-06-30',
  inspector: o.inspector || 'H. Maskuri, S.Ag', treasurer: o.treasurer || 'Elok Mutoharoh',
  cash: 0, bankBalance: 0, activityAdvance: 0, taxUnpaid: 0,
  balancePerCash: o.balancePerCash ?? 0, balancePerBku: o.balancePerBku ?? 0, difference: o.difference ?? 0,
  narrative: o.narrative || bapkNarrative('2026-06-30'),
  signatureSnapshot: { inspector: o.inspector || 'H. Maskuri, S.Ag', treasurer: o.treasurer || 'Elok Mutoharoh' }, status: 'signed', ...o,
})
const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-06-10', type: 'expense', description: 'x',
  category: 'Operasional', amount: 1000, method: 'Tunai', status: 'posted', createdAt: '', createdBy: 'u', ...o,
})
const officials: Official[] = [
  { id: 'o1', names: { canonical: 'H. Maskuri, S.Ag', variants: [] }, positions: [{ role: 'kepala_sekolah', verification: 'terverifikasi' }, { role: 'pemeriksa', verification: 'terverifikasi' }] },
  { id: 'o2', names: { canonical: 'Alfira Tri Emalia, S.Sos', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'menunggu_sk' }] },
]
const decrees: Decree[] = [
  { id: 'sk-p', kind: 'pemeriksaan_kas', number: '400.3/3336/101.01/2026', date: '2026-06-15', issuer: 'Dinas' },
  { id: 'sk-b1', kind: 'pengangkatan_bendahara', number: '4604', issuer: 'S', validFrom: '2026-01-01', validTo: '2026-06-30' },
  { id: 'sk-b2', kind: 'pengangkatan_bendahara', number: '4786', issuer: 'S', validFrom: '2026-07-01', validTo: '2026-12-31' },
]
const ctx = (o: { closings?: CashClosing[]; inspections?: CashInspection[]; transactions?: Transaction[]; officials?: Official[]; decrees?: Decree[]; bku?: BkuView } = {}): ValidateCtx => ({
  data: { openingBalance: 0, budgets: [], transactions: o.transactions || [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: o.closings || [], inspections: o.inspections || [], plans: [], planItems: [], artifacts: [], anomalies: [] } as AppData,
  masters: { school: { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'X', authority: 'Y', office: 'Z', city: 'Jombang' }, officials: o.officials || [], decrees: o.decrees || [], expenseCodes: [], categories: [], units: [], months: [], accounts: [], streams: [], reconciliations: [] } as Masters,
  year: 2026,
  bku: o.bku || { months: [], bankBalance: 0, cashBalance: 0, totalBalance: 0, openingBalance: 0 },
})
const only = (c: ValidateCtx, code: string) => runValidation(c).filter(f => f.ruleCode === code)

describe('R9 — konsistensi lintas dokumen', () => {
  it('BAPK.balancePerBku ≠ saldoAkhir BkuView bulan itu → warning', () => {
    const bku: BkuView = { months: [{ month: 6, canonical: 'Juni', rows: [], income: 0, expense: 0, saldoAwal: 0, saldoAkhir: 105600000 }], bankBalance: 0, cashBalance: 0, totalBalance: 0, openingBalance: 0 }
    const f = only(ctx({ inspections: [insp({ balancePerBku: 23461000 })], bku }), 'R9')
    expect(f.length).toBeGreaterThanOrEqual(1)
    expect(f[0].severity).toBe('warning')
  })
  it('BAPK.balancePerBku == saldoAkhir → 0 temuan', () => {
    const bku: BkuView = { months: [{ month: 6, canonical: 'Juni', rows: [], income: 0, expense: 0, saldoAwal: 0, saldoAkhir: 23461000 }], bankBalance: 0, cashBalance: 0, totalBalance: 0, openingBalance: 0 }
    expect(only(ctx({ inspections: [insp({ balancePerBku: 23461000 })], bku }), 'R9')).toHaveLength(0)
  })
  it('rantai RPK: previousClosingDate ≠ closing bulan sebelumnya → warning', () => {
    const f = only(ctx({ closings: [closing({ id: 'c5', month: 5, closingDate: '2026-05-31' }), closing({ id: 'c6', month: 6, closingDate: '2026-06-30', previousClosingDate: '2026-05-15' })] }), 'R9')
    expect(f.length).toBeGreaterThanOrEqual(1)
  })
})

describe('R10 — saldo bank turun tanpa entri sepadan', () => {
  it('bank Agu→Sep turun TANPA transaksi bank pengeluaran → warning', () => {
    const f = only(ctx({
      closings: [closing({ month: 8, bankBalance: 17137588 }), closing({ month: 9, bankBalance: 0 })],
      transactions: [tx({ id: 't', date: '2026-09-10', type: 'expense', amount: 5000, method: 'Tunai' })], // bukan bank (Tunai→kas)
    }), 'R10')
    expect(f).toHaveLength(1)
    expect(f[0].severity).toBe('warning')
  })
  it('bank turun DENGAN transaksi bank pengeluaran → 0', () => {
    const f = only(ctx({
      closings: [closing({ month: 8, bankBalance: 17137588 }), closing({ month: 9, bankBalance: 10000000 })],
      transactions: [tx({ id: 't', date: '2026-09-10', type: 'expense', amount: 7137588, method: 'Transfer', accountId: 'ab', transferKind: 'normal' })],
    }), 'R10')
    expect(f).toHaveLength(0)
  })
  it('< 2 closing → 0 temuan', () => {
    expect(only(ctx({ closings: [closing({ month: 8 })] }), 'R10')).toHaveLength(0)
  })
})

describe('R11 — narasi vs kalender nyata', () => {
  it('narasi hari salah (Selasa untuk 30 Jun 2026=Selasa? cek) → sesuai kode', () => {
    // 30 Juni 2026 = Selasa. Narasi benar → 0; narasi 'Senin' → warning.
    expect(bapkNarrative('2026-06-30')).toContain('Selasa')
    const fSalah = only(ctx({ inspections: [insp({ inspectionDate: '2026-06-30', narrative: 'Pada hari ini Senin, Tanggal Tiga Puluh Bulan Juni Tahun Dua Ribu Dua Puluh Enam yang bertanda tangan di bawah ini:' })] }), 'R11')
    expect(fSalah).toHaveLength(1)
    expect(fSalah[0].severity).toBe('warning')
  })
  it('narasi benar → 0', () => {
    expect(only(ctx({ inspections: [insp({ inspectionDate: '2026-06-30', narrative: bapkNarrative('2026-06-30') })] }), 'R11')).toHaveLength(0)
  })
  it('format SUMBER (placeholder "Hari ini,") hari benar → 0 (R11 cari nama hari, bukan kata pertama)', () => {
    const nar = 'Pada hari ini Hari ini, Selasa Tanggal  Tiga Puluh Bulan Juni Tahun Dua Ribu Dua Puluh Enam, yang bertanda tangan di bawah ini :'
    expect(only(ctx({ inspections: [insp({ inspectionDate: '2026-06-30', narrative: nar })] }), 'R11')).toHaveLength(0)
  })
  it('format SUMBER hari SALAH (Senin utk 30 Jun=Selasa) → warning', () => {
    const nar = 'Pada hari ini Hari ini, Senin Tanggal Tiga Puluh Bulan Juni Tahun Dua Ribu Dua Puluh Enam, yang bertanda tangan di bawah ini :'
    const f = only(ctx({ inspections: [insp({ inspectionDate: '2026-06-30', narrative: nar })] }), 'R11')
    expect(f).toHaveLength(1)
    expect(f[0].severity).toBe('warning')
  })
  it('narasi tanpa nama hari → dilewati (0 temuan, tidak melempar)', () => {
    const f = only(ctx({ inspections: [insp({ inspectionDate: '2026-06-30', narrative: 'Berita acara pemeriksaan kas.' })] }), 'R11')
    expect(f).toHaveLength(0)
  })
})

describe('R12 — identitas penand tangan vs master', () => {
  it('nama tak dikenal → warning', () => {
    const f = only(ctx({ closings: [closing({ closingOfficer: 'Budi tidak dikenal' })] }), 'R12')
    expect(f.some(x => x.severity === 'warning')).toBe(true)
  })
  it('Maskuri rangkap kepala+pemeriksa → info', () => {
    const f = only(ctx({ officials }), 'R12')
    expect(f.some(x => x.ruleCode === 'R12' && x.severity === 'info')).toBe(true)
  })
  it('penand tangan dikenal → tidak ada warning nama', () => {
    const f = only(ctx({ closings: [closing({ closingOfficer: 'Alfira Tri Emalia, S.Sos' })], officials }), 'R12')
    expect(f.some(x => x.severity === 'warning')).toBe(false)
  })
})

describe('R13 — SK bendahara cover tanggal dokumen', () => {
  it('BAPK Jul tanpa SK cover? (4786 Jul–Des ada) → 0; Jan–Jun pakai 4604', () => {
    // inspection Jul 2026 → SK 4786 cover → 0 temuan R13
    expect(only(ctx({ inspections: [insp({ month: 7, inspectionDate: '2026-07-31' })], decrees }), 'R13')).toHaveLength(0)
  })
  it('tanggal di luar semua SK → warning', () => {
    // 2027: tidak ada SK cover
    const f = only(ctx({ inspections: [insp({ month: 1, inspectionDate: '2027-01-15' })], decrees }), 'R13')
    expect(f.length).toBeGreaterThanOrEqual(1)
    expect(f[0].severity).toBe('warning')
  })
})

describe('R14 — BAPK ≥ tanggal SK pemeriksaan', () => {
  it('BAPK Feb 2026 < SK pemeriksaan 15 Jun 2026 → warning', () => {
    const f = only(ctx({ inspections: [insp({ month: 2, inspectionDate: '2026-02-28' })], decrees }), 'R14')
    expect(f).toHaveLength(1)
    expect(f[0].severity).toBe('warning')
  })
  it('BAPK Agu ≥ SK 15 Jun → 0', () => {
    expect(only(ctx({ inspections: [insp({ month: 8, inspectionDate: '2026-08-31' })], decrees }), 'R14')).toHaveLength(0)
  })
})

describe('R15 — dedupe impor historis', () => {
  it('2 tx impor sama (tanggal+amount+description) → error', () => {
    const f = only(ctx({ transactions: [tx({ id: 'a', importSource: 'historical_import', date: '2026-06-10', amount: 5000, description: 'SAMA' }), tx({ id: 'b', importSource: 'historical_import', date: '2026-06-10', amount: 5000, description: 'SAMA' })] }), 'R15')
    expect(f.some(x => x.severity === 'error')).toBe(true)
  })
  it('importSource tak dikenal → warning', () => {
    const f = only(ctx({ transactions: [tx({ id: 'a', importSource: 'sembarangan' })] }), 'R15')
    expect(f.some(x => x.severity === 'warning')).toBe(true)
  })
  it('tanpa impor → 0 temuan', () => {
    expect(only(ctx({ transactions: [tx({ id: 'a' })] }), 'R15')).toHaveLength(0)
  })
})