import { describe, it, expect } from 'vitest'
import { runValidation, type ValidateCtx } from './finding'
import { rupiahTerbilang } from '../receipts'
import type { AppData, Masters, Receipt, Transaction, BudgetPlanItem } from '../../types'
import type { BkuView } from '../ledger'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-06-10', type: 'expense', description: 'x',
  category: 'Operasional', amount: 1000, method: 'Tunai', status: 'posted', createdAt: '', createdBy: 'u', ...o,
})
const receipt = (o: Partial<Receipt> = {}): Receipt => ({
  id: o.id || 'r1', number: o.number || '001/X/2026',
  numberSegments: o.numberSegments || { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 },
  component: 'BBJ', amount: o.amount ?? 250000, amountInWords: o.amountInWords ?? rupiahTerbilang(250000),
  date: o.date || '2026-12-01', payerName: 'P', providerName: 'P', status: 'draft',
  lines: o.lines || [{ id: 'l1', receiptId: 'r1', description: 'x', qty: 1, unit: 'u', unitPrice: 250000, subtotal: 250000 }],
  ...o,
})
const planItem = (o: Partial<BudgetPlanItem> = {}): BudgetPlanItem => ({
  id: o.id || 'pi1', planId: 'p1', level: 'item', description: 'item', volume: 1, unit: 'u',
  unitPrice: o.unitPrice ?? 1000000, amount: o.amount ?? 1000000, allocations: [], reported: false, ...o,
})
const ctx = (o: { receipts?: Receipt[]; transactions?: Transaction[]; planItems?: BudgetPlanItem[]; masters?: Partial<Masters>; bku?: BkuView } = {}): ValidateCtx => ({
  data: { openingBalance: 0, budgets: [], transactions: o.transactions || [], disbursements: [], inventory: [], documents: [], audit: [], receipts: o.receipts || [], receiptCounters: [], closings: [], inspections: [], plans: [], planItems: o.planItems || [], artifacts: [], anomalies: [] } as AppData,
  masters: { school: { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'X', authority: 'Y', office: 'Z', city: 'Jombang' }, officials: [], decrees: [], expenseCodes: [], categories: [], units: [], months: [], accounts: [], streams: [], reconciliations: [], ...o.masters } as Masters,
  year: 2026,
  bku: o.bku || { months: [], bankBalance: 0, cashBalance: 0, totalBalance: 0, openingBalance: 0 },
})
const rules = (c: ValidateCtx) => runValidation(c).filter(f => ['R2', 'R5', 'R6', 'R7', 'R8'].includes(f.ruleCode))

describe('R2 — sufiks periode & segmen komponen vs tanggal/komponen', () => {
  it('monthRoman ≠ bulan tanggal → warning', () => {
    const f = rules(ctx({ receipts: [receipt({ date: '2026-03-15', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 } })] }))
    const r2 = f.filter(x => x.ruleCode === 'R2')
    expect(r2.length).toBeGreaterThanOrEqual(1)
    expect(r2[0].severity).toBe('warning')
  })
  it('component ≠ segmen nomor → warning', () => {
    const f = rules(ctx({ receipts: [receipt({ component: 'BM', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 } })] }))
    expect(f.filter(x => x.ruleCode === 'R2').length).toBeGreaterThanOrEqual(1)
  })
  it('cocok → 0 temuan R2', () => {
    const f = rules(ctx({ receipts: [receipt({ date: '2026-12-01', component: 'BBJ', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 } })] }))
    expect(f.filter(x => x.ruleCode === 'R2')).toHaveLength(0)
  })
})

describe('R5 — honor periode sama tidak dobel', () => {
  it('2 tx periodMonth+vendor+tahun sama → warning; vendor beda → 0', () => {
    const dobel = [tx({ id: 'a', periodMonth: 10, vendor: 'GTT 1', amount: 1000 }), tx({ id: 'b', periodMonth: 10, vendor: 'GTT 1', amount: 1000 })]
    expect(rules(ctx({ transactions: dobel })).filter(x => x.ruleCode === 'R5')).toHaveLength(1)
    const beda = [tx({ id: 'a', periodMonth: 10, vendor: 'GTT 1' }), tx({ id: 'b', periodMonth: 10, vendor: 'GTT 2' })]
    expect(rules(ctx({ transactions: beda })).filter(x => x.ruleCode === 'R5')).toHaveLength(0)
  })
  it('tanpa periodMonth → tidak dicek', () => {
    const f = rules(ctx({ transactions: [tx({ id: 'a' }), tx({ id: 'b' })] }))
    expect(f.filter(x => x.ruleCode === 'R5')).toHaveLength(0)
  })
})

describe('R6 — celah data (NaN/negatif)', () => {
  it('tx posted amount NaN → warning', () => {
    const f = rules(ctx({ transactions: [tx({ id: 'a', amount: NaN })] }))
    expect(f.filter(x => x.ruleCode === 'R6').length).toBeGreaterThanOrEqual(1)
  })
  it('data bersih → 0 temuan R6', () => {
    expect(rules(ctx({ transactions: [tx({ id: 'a', amount: 1000 })] })).filter(x => x.ruleCode === 'R6')).toHaveLength(0)
  })
})

describe('R7 — varian ejaan kategori vs master', () => {
  const masters = { categories: [{ id: 'c14', canonicalCode: '1.4', label: 'Penyediaan Alat', aliases: ['1.7', '1.7 Bahan/Alat/Media Pembelajaran'], formatMapping: {} }] }
  it('category = alias master → info', () => {
    const f = rules(ctx({ transactions: [tx({ id: 'a', category: '1.7 Bahan/Alat/Media Pembelajaran' })], masters }))
    const r7 = f.filter(x => x.ruleCode === 'R7')
    expect(r7).toHaveLength(1)
    expect(r7[0].severity).toBe('info')
  })
  it('category kanonik/bebas → 0 temuan R7', () => {
    expect(rules(ctx({ transactions: [tx({ id: 'a', category: '1.4 Penyediaan Alat' })], masters })).filter(x => x.ruleCode === 'R7')).toHaveLength(0)
    expect(rules(ctx({ transactions: [tx({ id: 'a', category: 'Operasional' })], masters })).filter(x => x.ruleCode === 'R7')).toHaveLength(0)
  })
})

describe('R8 — realisasi > pagu (fixture 2026: BANK SAMPAH 3×, KOMPUTER SET 2×)', () => {
  it('realisasi item > amount item → error', () => {
    // pagu item 1.800.000; realisasi 3 tx = 1.800.000 + 1.467.168 + ... → > pagu
    const items = [planItem({ id: 'pi1', amount: 1800000, description: 'BANK SAMPAH' })]
    const txs = [
      tx({ id: 'a', budgetId: 'pi1', amount: 1800000 }),
      tx({ id: 'b', budgetId: 'pi1', amount: 1467168 }),
    ]
    const f = rules(ctx({ transactions: txs, planItems: items }))
    const r8 = f.filter(x => x.ruleCode === 'R8')
    expect(r8.length).toBeGreaterThanOrEqual(1)
    expect(r8[0].severity).toBe('error')
  })
  it('realisasi ≤ pagu → 0 temuan R8', () => {
    const items = [planItem({ id: 'pi1', amount: 5000000 })]
    const txs = [tx({ id: 'a', budgetId: 'pi1', amount: 1800000 })]
    expect(rules(ctx({ transactions: txs, planItems: items })).filter(x => x.ruleCode === 'R8')).toHaveLength(0)
  })
  it('tx tanpa budgetId / item tanpa realisasi → tidak dicek', () => {
    const items = [planItem({ id: 'pi1', amount: 1000 })]
    expect(rules(ctx({ transactions: [tx({ id: 'a', amount: 999999 })], planItems: items })).filter(x => x.ruleCode === 'R8')).toHaveLength(0)
  })
})