import { describe, it, expect } from 'vitest'
import { runValidation, dedupKey, type ValidateCtx } from './finding'
import { rupiahTerbilang } from '../receipts'
import type { AppData, Masters, Receipt } from '../../types'
import type { BkuView } from '../ledger'

const receipt = (o: Partial<Receipt> = {}): Receipt => ({
  id: o.id || 'r1', number: o.number || '001/SMK-YPM14/BPOPP/BBJ/XII/2026',
  numberSegments: o.numberSegments || { seq: 1, schoolCode: 'SMK-YPM14', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 },
  component: 'BBJ', amount: o.amount ?? 250000, amountInWords: o.amountInWords ?? rupiahTerbilang(250000),
  date: o.date || '2026-12-19', payerName: 'PT A', providerName: 'PT A', status: 'draft',
  lines: o.lines || [{ id: 'l1', receiptId: 'r1', description: 'x', qty: 1, unit: 'u', unitPrice: 250000, subtotal: 250000 }],
  ...o,
})
const ctx = (receipts: Receipt[], o: Partial<ValidateCtx> = {}): ValidateCtx => ({
  data: { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts, receiptCounters: [], closings: [], inspections: [], plans: [], planItems: [], artifacts: [], anomalies: [] } as AppData,
  masters: { school: { schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'X', authority: 'Y', office: 'Z', city: 'Jombang' }, officials: [], decrees: [], expenseCodes: [], categories: [], units: [], months: [], accounts: [], streams: [], reconciliations: [] } as Masters,
  year: 2026,
  bku: { months: [], bankBalance: 0, cashBalance: 0, totalBalance: 0, openingBalance: 0 } as BkuView,
  ...o,
})

describe('R1 — nomor kuitansi unik', () => {
  it('nomor lengkap sama dua kali → 1 error', () => {
    const f = runValidation(ctx([receipt({ id: 'a', number: '001/X/2026', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 } }), receipt({ id: 'b', number: '001/X/2026', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 } })]))
    const r1 = f.filter(x => x.ruleCode === 'R1')
    expect(r1).toHaveLength(1)
    expect(r1[0].severity).toBe('error')
    expect(r1[0].entityRefs.map(e => e.id).sort()).toEqual(['a', 'b'])
  })
  it('nomor unik → 0 temuan R1', () => {
    const f = runValidation(ctx([receipt({ id: 'a', number: '001/X', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 } }), receipt({ id: 'b', number: '002/X', numberSegments: { seq: 2, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 } })]))
    expect(f.filter(x => x.ruleCode === 'R1')).toHaveLength(0)
  })
})

describe('R3 — Σ baris = Jumlah = Terbilang', () => {
  it('Σ baris ≠ amount → error', () => {
    const f = runValidation(ctx([receipt({ id: 'a', amount: 250000, amountInWords: rupiahTerbilang(250000), lines: [{ id: 'l1', receiptId: 'a', description: 'x', qty: 1, unit: 'u', unitPrice: 100000, subtotal: 100000 }] })]))
    const r3 = f.filter(x => x.ruleCode === 'R3')
    expect(r3.length).toBeGreaterThanOrEqual(1)
    expect(r3[0].severity).toBe('error')
  })
  it('amountInWords ≠ terbilang(amount) → error', () => {
    const f = runValidation(ctx([receipt({ id: 'a', amount: 250000, amountInWords: 'salah', lines: [{ id: 'l1', receiptId: 'a', description: 'x', qty: 1, unit: 'u', unitPrice: 250000, subtotal: 250000 }] })]))
    expect(f.filter(x => x.ruleCode === 'R3').length).toBeGreaterThanOrEqual(1)
  })
  it('konsisten → 0 temuan R3', () => {
    const f = runValidation(ctx([receipt({ id: 'a', amount: 250000, amountInWords: rupiahTerbilang(250000), lines: [{ id: 'l1', receiptId: 'a', description: 'x', qty: 1, unit: 'u', unitPrice: 150000, subtotal: 150000 }, { id: 'l2', receiptId: 'a', description: 'y', qty: 1, unit: 'u', unitPrice: 100000, subtotal: 100000 }] })]))
    expect(f.filter(x => x.ruleCode === 'R3')).toHaveLength(0)
  })
})

describe('R4 — settleDate ≥ date', () => {
  it('settleDate < date → warning', () => {
    const f = runValidation(ctx([receipt({ id: 'a', date: '2026-12-19', settleDate: '2026-12-01' })]))
    const r4 = f.filter(x => x.ruleCode === 'R4')
    expect(r4).toHaveLength(1)
    expect(r4[0].severity).toBe('warning')
  })
  it('settleDate ≥ date / tanpa settleDate → 0', () => {
    const f = runValidation(ctx([receipt({ id: 'a', date: '2026-12-01', settleDate: '2026-12-19' }), receipt({ id: 'b', date: '2026-12-01' })]))
    expect(f.filter(x => x.ruleCode === 'R4')).toHaveLength(0)
  })
})

describe('orkestrator', () => {
  it('dedupKey stabil & dependen urutan entityRefs', () => {
    const a = { ruleCode: 'R1' as const, severity: 'error' as const, entityRefs: [{ type: 'receipt', id: 'a' }, { type: 'receipt', id: 'b' }], message: 'm', evidence: 'e' }
    const b = { ruleCode: 'R1' as const, severity: 'error' as const, entityRefs: [{ type: 'receipt', id: 'b' }, { type: 'receipt', id: 'a' }], message: 'm', evidence: 'e' }
    expect(dedupKey(a)).toBe(dedupKey(b))
  })
  it('data bersih → 0 temuan; runValidation tidak melempar', () => {
    expect(runValidation(ctx([]))).toEqual([])
  })
})