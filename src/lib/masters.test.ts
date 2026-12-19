import { describe, it, expect, beforeEach } from 'vitest'
import { defaultMasters, mergeMasters, loadMasters, saveMasters, MASTERS_KEY } from './masters'
import type { Masters } from '../types'

const store: Record<string, string> = {}
;(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
beforeEach(() => { for (const k of Object.keys(store)) delete store[k] })

describe('seed defaultMasters', () => {
  it('dua aliran: main aktif 236732832 cair 2026-05-26; legacy-52jt unreconciled 52137588 TANPA tanggal pencairan', () => {
    const main = defaultMasters.streams.find(s => s.id === 'main')!
    const legacy = defaultMasters.streams.find(s => s.id === 'legacy-52jt')!
    expect(main).toMatchObject({ totalAmount: 236732832, receivedDate: '2026-05-26', rkasFormat: 'official', status: 'active' })
    expect(main.disbursementRef).toBe('35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026')
    expect(legacy).toMatchObject({ totalAmount: 52137588, rkasFormat: 'tw', status: 'unreconciled' })
    expect(legacy.receivedDate).toBeUndefined()
    expect(legacy.disbursementRef).toBeUndefined()
  })
  it('legacy-52jt tanpa akun; main punya bank + kas openingBalance 0', () => {
    expect(defaultMasters.accounts.filter(a => a.streamId === 'legacy-52jt')).toHaveLength(0)
    const mainAcc = defaultMasters.accounts.filter(a => a.streamId === 'main')
    expect(mainAcc.map(a => a.type).sort()).toEqual(['bank', 'cash'])
    expect(mainAcc.every(a => a.openingBalance === 0)).toBe(true)
  })
  it('pejabat: Maskuri kepala(pending SK)+pemeriksa; Alfira bendahara(pending SK); Nur Said/Elok/Riza historis; varian Elok', () => {
    const by = (frag: string) => defaultMasters.officials.find(o => o.names.canonical.toUpperCase().includes(frag))!
    const maskuri = by('MASKURI')
    expect(maskuri.positions.some(p => p.role === 'kepala_sekolah' && p.verification === 'menunggu_sk')).toBe(true)
    expect(maskuri.positions.some(p => p.role === 'pemeriksa' && p.verification === 'terverifikasi')).toBe(true)
    expect(by('ALFIRA').positions.some(p => p.role === 'bendahara_bopp' && p.verification === 'menunggu_sk')).toBe(true)
    expect(by('NUR SAID').positions.every(p => p.verification === 'historis')).toBe(true)
    const elok = by('ELOK')
    expect(elok.names.variants).toContain('ELOK MUTOHATOH')
    expect(elok.positions.every(p => p.verification === 'historis')).toBe(true)
    expect(by('RIZA').positions.every(p => p.verification === 'historis')).toBe(true)
    expect(by('EKO').nip).toBe('197003161994121004')
  })
  it('tiga SK: pemeriksaan 400.3/3336/101.01/2026 (15 Juni 2026); bendahara 4604 (Jan–Jun 2026) & 4786 (Jul–Des 2026)', () => {
    expect(defaultMasters.decrees.find(d => d.kind === 'pemeriksaan_kas')).toMatchObject({ number: '400.3/3336/101.01/2026', date: '2026-06-15' })
    expect(defaultMasters.decrees.find(d => d.number === '4604/104/12/37/SK/VII/2025')).toMatchObject({ validFrom: '2026-01-01', validTo: '2026-06-30' })
    expect(defaultMasters.decrees.find(d => d.number === '4786/104/12/37/SK/VII/2026')).toMatchObject({ validFrom: '2026-07-01', validTo: '2026-12-31' })
    expect(defaultMasters.decrees).toHaveLength(3)
  })
  it('kategori: 5 kanonik; 1.4 memiliki alias 1.7', () => {
    expect(defaultMasters.categories.map(c => c.canonicalCode).sort()).toEqual(['1.1', '1.3', '1.4', '1.5', '1.6'])
    expect(defaultMasters.categories.find(c => c.canonicalCode === '1.4')!.aliases).toContain('1.7')
  })
  it('bulan & satuan memuat alias typo dokumen', () => {
    expect(defaultMasters.months.find(m => m.month === 11)!.aliases).toContain('NOPEMBER')
    expect(defaultMasters.months.find(m => m.month === 2)!.aliases).toContain('PEBRUARI')
    expect(defaultMasters.units.find(u => u.canonical === 'Jam/Guru')!.aliases).toContain('GURU/JAM')
    expect(defaultMasters.months).toHaveLength(12)
  })
  it('empat kode belanja ter-seed', () => {
    expect(defaultMasters.expenseCodes.map(c => c.code).sort()).toEqual(['5.2.1.0.4.0.1', '5.2.2.2.7.0.1', '5.2.3.2.8.0.1', '5.2.3.2.8.0.2'])
  })
  it('rekonsiliasi legacy terbuka (pending) + identitas sekolah benar', () => {
    expect(defaultMasters.reconciliations).toHaveLength(1)
    expect(defaultMasters.reconciliations[0]).toMatchObject({ streamId: 'legacy-52jt', conclusion: 'pending' })
    expect(defaultMasters.school).toMatchObject({ schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', city: 'Jombang' })
  })
})

describe('merge & load/save', () => {
  it('merge: bagian yang ada (termasuk array kosong) dimenangkan user; bagian hilang diisi default', () => {
    const merged = mergeMasters({ ...defaultMasters, streams: [], officials: [] })
    expect(merged.streams).toEqual([])
    expect(merged.decrees).toEqual(defaultMasters.decrees)
  })
  it('merge: input non-object/rusak -> defaultMasters penuh', () => {
    expect(mergeMasters('rusak')).toEqual(defaultMasters)
    expect(mergeMasters(null)).toEqual(defaultMasters)
    expect(mergeMasters({ school: 123 })).toEqual(defaultMasters)
  })
  it('loadMasters tanpa key -> default; round-trip save/load memertahankan status unreconciled + edit user', () => {
    expect(loadMasters()).toEqual(defaultMasters)
    const custom: Masters = { ...defaultMasters, streams: defaultMasters.streams.map(s => s.id === 'legacy-52jt' ? { ...s, name: 'Diubah user' } : s) }
    saveMasters(custom)
    const loaded = loadMasters()
    expect(loaded.streams.find(s => s.id === 'legacy-52jt')).toMatchObject({ name: 'Diubah user', status: 'unreconciled' })
  })
  it('Review Focus #4: saveData (key data) tidak menyentuh key masters', async () => {
    const { saveData } = await import('./store')
    saveMasters({ ...defaultMasters, school: { ...defaultMasters.school, city: 'TestCity' } })
    saveData({ openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: [], inspections: [], plans: [], planItems: [], artifacts: [], anomalies: [] })
    expect(loadMasters().school.city).toBe('TestCity')
  })
  it('MASTERS_KEY adalah simbopp-ypm-masters-v1', () => {
    expect(MASTERS_KEY).toBe('simbopp-ypm-masters-v1')
  })
})