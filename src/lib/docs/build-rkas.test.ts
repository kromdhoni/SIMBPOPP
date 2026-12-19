import { describe, it, expect } from 'vitest'
import { docKop, buildRkasDoc, sigRkas } from './build-rkas'
import type { SchoolIdentity, BudgetPlan, BudgetPlanItem, Masters } from '../../types'

const school: SchoolIdentity = { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', authority: 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', office: 'CABANG DINAS WILAYAH KAB. JOMBANG', city: 'Jombang' }
const plan = (o: Partial<BudgetPlan> = {}): BudgetPlan => ({
  id: 'p1', year: 2026, streamId: 'main', format: 'official', versionType: 'awal',
  status: 'approved', approvedAt: '2026-12-19T00:00:00.000Z', signatoriesSnapshot: [], ...o,
})
const g = (id: string, label: string): BudgetPlanItem => ({ id, planId: 'p1', level: 'group', groupLabel: label, description: '', volume: 0, unit: '', unitPrice: 0, amount: 0, allocations: [], reported: false })
const leaf = (id: string, parent: string, desc: string, vol: number, price: number): BudgetPlanItem => ({ id, planId: 'p1', parentItemId: parent, level: 'item', description: desc, volume: vol, unit: 'unit', unitPrice: price, amount: vol * price, allocations: [], reported: false })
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
  it('snapshot KOSONG (migrasi) → nama kosong, TIDAK mengarang; note provenans plan diteruskan ke doc', () => {
    const s = sigRkas(plan(), 'Jombang')
    expect(s.columns.every(c => !c.name)).toBe(true)
    expect(s.columns.map(c => c.role)).toEqual(['Kepala Cabang Dinas', 'Kepala Sekolah', 'Bendahara Dana BPOPP'])
    // builder meneruskan plan.note apa adanya (provenans migrasi); tanpa note → note undefined
    const doc = buildRkasDoc(plan({ note: 'Migrasi — penand tangan asli: Nur Said, S.Pd & Eko Redjo Sunariyanto' }), [], masters(), 'dinas')
    expect(doc.note).toContain('Nur Said')
    expect(buildRkasDoc(plan(), [], masters(), 'dinas').note).toBeUndefined()
  })
})

describe('buildRkasDoc', () => {
  const items = [g('g1', '1.5 Sarana Prasarana'), leaf('i1', 'g1', 'AC DAIKIN 2 PK', 1, 9000000), leaf('i2', 'g1', 'MEJA', 10, 150000), g('g2', '1.6 Jasa GTT/PTT'), leaf('i3', 'g2', 'HONOR GTT', 12, 2500000)]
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