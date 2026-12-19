import { describe, it, expect } from 'vitest'
import { buildKuitansiDoc } from './build-kuitansi'
import type { Receipt, SchoolIdentity } from '../../types'

const school: SchoolIdentity = { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', authority: 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', office: 'CABANG DINAS WILAYAH KAB. JOMBANG', city: 'Jombang' }
const receipt = (o: Partial<Receipt> = {}): Receipt => ({
  id: 'r1', number: '001/SMK-YPM14/BPOPP/BBJ/XII/2026',
  numberSegments: { seq: 1, schoolCode: 'SMK-YPM14', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 },
  component: 'BBJ', amount: 250000, amountInWords: 'dua ratus lima puluh ribu',
  date: '2026-12-19', payerName: 'PT A', providerName: 'PT A', status: 'draft',
  lines: [
    { id: 'l1', receiptId: 'r1', description: 'BARANG A', qty: 1, unit: 'set', unitPrice: 150000, subtotal: 150000, transactionId: 't1' },
    { id: 'l2', receiptId: 'r1', description: 'BARANG B', qty: 2, unit: 'box', unitPrice: 50000, subtotal: 100000, transactionId: 't2' },
  ],
  ...o,
})

describe('buildKuitansiDoc', () => {
  it('fields form: NO/TANGGAL/KOMPONEN/TERIMA DARI/TERBILANG (#...#)/STATUS', () => {
    const doc = buildKuitansiDoc(receipt(), { kepala: 'H. Maskuri, S.Ag', bendahara: 'Alfira Tri Emalia, S.Sos', penyedia: 'PT A' }, 'internal', school)
    const f = Object.fromEntries((doc.fields || []).map(x => [x.label, x.value]))
    expect(f['NO. KUITANSI']).toBe('001/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(f['TERBILANG']).toBe('#dua ratus lima puluh ribu#')
    expect(f['TERIMA DARI']).toBe('PT A')
    expect(f['KOMPONEN PEMBIAYAAN']).toBe('BBJ')
    expect(f['TANGGAL']).toBe('2026-12-19')
  })
  it('baris pembayaran per line + JUMLAH numerik; amountCols menandai kolom uang', () => {
    const doc = buildKuitansiDoc(receipt(), {}, 'internal', school)
    expect(doc.headers).toEqual(['URAIAN', 'QTY', 'H.SATUAN', 'SUBTOTAL'])
    expect(doc.rows).toHaveLength(3) // 2 baris + JUMLAH
    expect(doc.rows[0]).toEqual(['BARANG A', 1, 150000, 150000])
    expect(doc.rows[2][0]).toBe('JUMLAH')
    expect(doc.rows[2][3]).toBe(250000)
    expect(doc.amountCols).toEqual([2, 3])
  })
  it('sig 3 kolom (§6): Setuju dibayar (Kepala) · Lunas dibayar (Bendahara BPOPP) · Penyedia/Yang Menerima', () => {
    const doc = buildKuitansiDoc(receipt(), { kepala: 'H. Maskuri, S.Ag', bendahara: 'Alfira Tri Emalia, S.Sos', penyedia: 'PT A' }, 'internal', school)
    expect(doc.sig.columns.map(c => c.role)).toEqual(['Setuju dibayar (Kepala)', 'Lunas dibayar tgl (Bendahara BPOPP)', 'Penyedia/Yang Menerima'])
    expect(doc.sig.columns[0].name).toBe('H. Maskuri, S.Ag')
    expect(doc.sig.columns[1].name).toBe('Alfira Tri Emalia, S.Sos')
    expect(doc.sig.columns[2].name).toBe('PT A')
    expect(doc.sig.place).toBe('Jombang')
  })
  it('kop dinas memuat authority; internal tidak', () => {
    expect(buildKuitansiDoc(receipt(), {}, 'dinas', school).kop.join('|')).toContain('DINAS PENDIDIKAN')
    expect(buildKuitansiDoc(receipt(), {}, 'internal', school).kop.join('|')).not.toContain('DINAS PENDIDIKAN')
  })
  it('status settled memuat tanggal lunas di fields', () => {
    const doc = buildKuitansiDoc(receipt({ status: 'settled', settleDate: '2026-12-28' }), {}, 'internal', school)
    const f = Object.fromEntries((doc.fields || []).map(x => [x.label, x.value]))
    expect(f['STATUS']).toContain('Lunas')
    expect(f['STATUS']).toContain('2026-12-28')
  })
})