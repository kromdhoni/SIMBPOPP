import { describe, it, expect } from 'vitest'
import { buildBkuDoc } from './build-bku'
import { buildRpkDoc } from './build-rpk'
import { buildBapkDoc } from './build-bapk'
import type { SchoolIdentity, CashClosing, CashInspection } from '../../types'
import type { BkuView } from '../ledger'

const school: SchoolIdentity = { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', authority: 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', office: 'CABANG DINAS WILAYAH KAB. JOMBANG', city: 'Jombang' }

const bkuView = (o: Partial<BkuView> = {}): BkuView => ({
  months: [
    { month: 11, canonical: 'November', rows: [
      { date: '2026-11-05', noBukti: '001/SMK-YPM14/BPOPP/BBJ/XI/2026', uraian: 'BELANATA ATK', penerimaan: 0, pengeluaran: 900000, saldo: 900000 },
    ], income: 0, expense: 900000, saldoAwal: 900000, saldoAkhir: 0 },
    { month: 12, canonical: 'Desember', rows: [
      { date: '2026-12-01', noBukti: '', uraian: 'HONOR', penerimaan: 500000, pengeluaran: 0, saldo: 500000 },
    ], income: 500000, expense: 0, saldoAwal: 0, saldoAkhir: 500000 },
  ],
  bankBalance: 0, cashBalance: 500000, totalBalance: 500000, openingBalance: 900000, ...o,
})

describe('buildBkuDoc', () => {
  it('baris: seksi bulan + SALDO SEBELUMNYA + tx + SALDO bulan; footer SALDO BANK/KAS/TOTAL', () => {
    const doc = buildBkuDoc(bkuView(), 2026, school, 'dinas')
    const texts = doc.rows.map(r => String(r[1] || r[0]))
    expect(texts).toContain('SALDO SEBELUMNYA')
    expect(doc.rows.some(r => String(r[0]).startsWith('BULAN NOVEMBER'))).toBe(true)
    expect(doc.rows.some(r => String(r[0]).startsWith('SALDO DESEMBER'))).toBe(true)
    expect(doc.footer).toBeDefined()
    const flat = (doc.footer || []).flat().join('|')
    expect(flat).toContain('SALDO BANK')
    expect(flat).toContain('SALDO TOTAL')
    expect(doc.kop.join('|')).toContain('DINAS PENDIDIKAN')
  })
  it('NO BUKTI kuitansi tampil di baris tx', () => {
    const doc = buildBkuDoc(bkuView(), 2026, school, 'internal')
    expect(doc.rows.some(r => r.map(String).join('|').includes('001/SMK-YPM14/BPOPP/BBJ/XI/2026'))).toBe(true)
  })
  it('sig BKU: KAB. JOMBANG + Kepala Sekolah · Bendahara', () => {
    const doc = buildBkuDoc(bkuView(), 2026, school, 'internal')
    expect(doc.sig.place).toBe('Kab. Jombang')
    expect(doc.sig.columns.map(c => c.role)).toEqual(['Kepala Sekolah', 'Bendahara'])
  })
})

const closing = (o: Partial<CashClosing> = {}): CashClosing => ({
  id: 'c1', year: 2026, month: 6, streamId: 'main', closingDate: '2026-06-30', closingOfficer: 'Alfira Tri Emalia, S.Sos',
  receiptsTotal: 35000000, expensesTotal: 28676588, bkuBalance: 6323412, cashBalance: 6323412,
  paper: [{ denom: 100000, count: 63 }, { denom: 20000, count: 1 }, { denom: 2000, count: 1 }, { denom: 1000, count: 1 }],
  coins: 412, bankBalance: 17137588, activityAdvance: 0, taxUnpaid: 0,
  paperTotal: 6323000, subTotal: 17138000, total: 23461000, difference: 0, status: 'draft', ...o,
})

describe('buildRpkDoc', () => {
  it('a–e + Terdiri Dari + TOTAL 23.461.000 + Perbedaan 0 (fixture Juni §2.5)', () => {
    const doc = buildRpkDoc(closing(), school, 'internal')
    const flat = doc.rows.flat().map(String).join('|')
    expect(flat).toContain('35000000')   // a
    expect(flat).toContain('28676588')   // b
    expect(flat).toContain('6323412')    // c/d
    expect(flat).toContain('23461000')   // TOTAL
    expect(doc.title).toContain('REGISTRASI PENUTUPAN KAS')
    expect(doc.sig.columns[0].role).toContain('BENDAHARA PENGELUARAN PEMBANTU')
  })
  it('pecahan kertas per denom + JUMLAH kertas', () => {
    const doc = buildRpkDoc(closing(), school, 'internal')
    expect(doc.rows.some(r => String(r[0]).includes('100000') && String(r[1]) === '63')).toBe(true)
  })
})

const insp = (o: Partial<CashInspection> = {}): CashInspection => ({
  id: 'i1', year: 2026, month: 6, streamId: 'main', inspectionDate: '2026-06-30',
  inspector: 'H. Maskuri, S.Ag', inspectorDecreeId: 'sk1', treasurer: 'Elok Mutoharoh', treasurerDecreeId: 'sk2',
  cash: 6323412, bankBalance: 17137588, activityAdvance: 0, taxUnpaid: 0,
  balancePerCash: 23461000, balancePerBku: 23461000, difference: 0,
  narrative: 'Pada hari ini Selasa, Tanggal Tiga Puluh Bulan Juni Tahun Dua Ribu Dua Puluh Enam yang bertanda tangan di bawah ini:',
  signatureSnapshot: { inspector: 'H. Maskuri, S.Ag', treasurer: 'Elok Mutoharoh' }, status: 'draft', ...o,
})

describe('buildBapkDoc', () => {
  it('subtitle = narasi; baris a–g; e=23.461.000; g=0 (fixture Juni §2.6)', () => {
    const doc = buildBapkDoc(insp(), school, 'internal')
    expect(doc.subtitle).toContain('Pada hari ini')
    const flat = doc.rows.flat().map(String).join('|')
    expect(flat).toContain('6323412')    // a tunai
    expect(flat).toContain('17137588')   // b bank
    expect(flat).toContain('23461000')   // e & f
    expect(doc.title).toContain('BERITA ACARA PEMERIKSAAN KAS')
    expect(doc.sig.columns.map(c => c.role)).toEqual(['Pemeriksa', 'Bendahara Pengeluaran Pembantu'])
  })
  it('selisih ≠ 0 tampil (g numerik)', () => {
    const doc = buildBapkDoc(insp({ difference: 5000, balancePerCash: 23466000 }), school, 'internal')
    expect(doc.rows.some(r => r.map(String).join('|').includes('5000'))).toBe(true)
  })
})