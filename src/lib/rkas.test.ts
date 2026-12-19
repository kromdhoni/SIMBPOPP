import { describe, it, expect } from 'vitest'
import { migrateBudgetItems, buildTree, allocSum, canTransition, PLAN_TRANSITIONS, snapshotSignatories, planTotal } from './rkas'
import type { BudgetItem, Official, ActivityCategory, BudgetPlanItem } from '../types'

const bi = (o: Partial<BudgetItem> = {}): BudgetItem => ({
  id: o.id || 'RKAS-001', year: 2026, code: o.code || 'RKAS-001', component: o.component || '1.5 Sarana Prasarana',
  description: o.description || 'AC DAIKIN 2 PK', volume: o.volume ?? 1, unit: o.unit || 'unit',
  unitPrice: o.unitPrice ?? 9000000, status: 'active', createdAt: '', ...o,
})
const officials: Official[] = [
  { id: 'o1', names: { canonical: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', variants: [] }, positions: [{ role: 'kepala_cabang', verification: 'terverifikasi' }], nip: '197003161994121004' },
  { id: 'o2', names: { canonical: 'H. Maskuri, S.Ag', variants: [] }, positions: [{ role: 'kepala_sekolah', verification: 'menunggu_sk' }] },
  { id: 'o3', names: { canonical: 'Alfira Tri Emalia, S.Sos', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'menunggu_sk' }] },
  { id: 'o4', names: { canonical: 'Elok Mutoharoh', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'historis' }] },
]
const categories: ActivityCategory[] = [
  { id: 'c15', canonicalCode: '1.5', label: 'Pengadaan Sarana', aliases: [] },
  { id: 'c16', canonicalCode: '1.6', label: 'Jasa GTT/PTT', aliases: [] },
]

describe('migrateBudgetItems', () => {
  const budgets = [
    bi({ id: 'RKAS-001', description: 'AC DAIKIN 2 PK', volume: 1, unitPrice: 9000000 }),
    bi({ id: 'RKAS-002', component: '1.6 Jasa GTT/PTT', description: 'HONOR GTT', volume: 12, unit: 'bulan', unitPrice: 2500000, reported: true }),
  ]
  it('ID item dipertahankan (realisasi budgetId tidak putus)', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const leafs = items.filter(i => i.level === 'item')
    expect(leafs.map(i => i.id)).toEqual(['RKAS-001', 'RKAS-002'])
  })
  it('satu group per komponen unik; item anak group-nya', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const groups = items.filter(i => i.level === 'group')
    expect(groups.map(g => g.groupLabel)).toEqual(['1.5 Sarana Prasarana', '1.6 Jasa GTT/PTT'])
    const g15 = groups[0]
    expect(items.filter(i => i.parentItemId === g15.id).map(i => i.id)).toEqual(['RKAS-001'])
  })
  it('categoryId derived; amount = volume×unitPrice; reported dipertahankan', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const leafs = items.filter(i => i.level === 'item')
    expect(leafs[0].categoryId).toBe('c15')
    expect(leafs[1].categoryId).toBe('c16')
    expect(leafs[0].amount).toBe(9000000)
    expect(leafs[1].amount).toBe(30000000)
    expect(leafs[1].reported).toBe(true)
    expect(leafs[0].reported).toBe(false)
  })
  it('plan: official/awal/approved; snapshot KOSONG + note provenans; streamId & year benar', () => {
    const { plan } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    expect(plan).toMatchObject({ year: 2026, streamId: 'main', format: 'official', versionType: 'awal', status: 'approved' })
    expect(plan.signatoriesSnapshot).toEqual([])
    expect(plan.note).toContain('Nur Said')
    expect(plan.note).toContain('Eko')
    expect(plan.approvedAt).toBeTruthy()
  })
  it('planId sama di plan & semua item; importSource migration', () => {
    const { plan, items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    expect(items.every(i => i.planId === plan.id)).toBe(true)
    expect(items.filter(i => i.level === 'item').every(i => i.importSource === 'migration')).toBe(true)
  })
})

describe('buildTree & planTotal & allocSum', () => {
  const g = (id: string, label: string): BudgetPlanItem => ({ id, planId: 'p', level: 'group', groupLabel: label, description: '', volume: 0, unit: '', unitPrice: 0, amount: 0, allocations: [], reported: false })
  // Helpers dinamai leaf/bukan 'it' agar tidak menaungi global vitest `it`.
  const leaf = (id: string, parent: string, amount: number): BudgetPlanItem => ({ id, planId: 'p', parentItemId: parent, level: 'item', description: id, volume: 1, unit: 'u', unitPrice: amount, amount, allocations: [], reported: false })
  it('pohon: group → item mengikuti urutan kemunculan; item yatim tetap tampil', () => {
    const items = [g('g1', 'A'), leaf('i1', 'g1', 100), g('g2', 'B'), leaf('i2', 'g2', 200), leaf('i3', 'g-x', 50)]
    const tree = buildTree(items)
    expect(tree.map(t => t.group?.groupLabel ?? '(tanpa kelompok)')).toEqual(['A', 'B', '(tanpa kelompok)'])
    expect(tree[0].items.map(i => i.id)).toEqual(['i1'])
    expect(tree[2].items.map(i => i.id)).toEqual(['i3'])
  })
  it('planTotal hanya level item; allocSum menjumlah', () => {
    const items = [g('g1', 'A'), leaf('i1', 'g1', 100), leaf('i2', 'g1', 250)]
    expect(planTotal(items)).toBe(350)
    expect(allocSum([{ tw: 1, amount: 100 }, { tw: 2, amount: 50 }])).toBe(150)
    expect(allocSum([])).toBe(0)
  })
})

describe('transisi status plan', () => {
  it('transisi valid: draft→submitted→approved; submitted→draft; approved→revoked', () => {
    expect(canTransition('draft', 'submitted')).toBe(true)
    expect(canTransition('submitted', 'approved')).toBe(true)
    expect(canTransition('submitted', 'draft')).toBe(true)
    expect(canTransition('approved', 'revoked')).toBe(true)
  })
  it('transisi invalid: approved→draft, revoked→apa pun, draft→approved (lompat)', () => {
    expect(canTransition('approved', 'draft')).toBe(false)
    expect(canTransition('revoked', 'draft')).toBe(false)
    expect(canTransition('draft', 'approved')).toBe(false)
    expect(PLAN_TRANSITIONS.revoked).toEqual([])
  })
})

describe('snapshotSignatories', () => {
  it('per peran kepala_cabang→kepala_sekolah→bendahara_bopp; terverifikasi dulu, menunggu_sk berikutnya', () => {
    const s = snapshotSignatories(officials)
    expect(s).toHaveLength(3)
    expect(s[0]).toMatchObject({ role: 'Kepala Cabang Dinas', name: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', nip: '197003161994121004' })
    expect(s[1]).toMatchObject({ role: 'Kepala Sekolah', name: 'H. Maskuri, S.Ag' })
    expect(s[2]).toMatchObject({ role: 'Bendahara BPOPP', name: 'Alfira Tri Emalia, S.Sos' })
  })
  it('historis TIDAK diambil otomatis; peran tanpa kandidat omit', () => {
    const onlyHistoris: Official[] = [{ id: 'o4', names: { canonical: 'Elok Mutoharoh', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'historis' }] }]
    expect(snapshotSignatories(onlyHistoris)).toEqual([])
  })
})