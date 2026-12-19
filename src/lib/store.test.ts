import { describe, it, expect, beforeEach } from 'vitest'
import { loadData, saveData } from './store'

const store: Record<string, string> = {}
;(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
beforeEach(() => { for (const k of Object.keys(store)) delete store[k] })

describe('backfill AppData Fase 2', () => {
  it('data lama tanpa receipts/receiptCounters → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.receipts).toEqual([])
    expect(d.receiptCounters).toEqual([])
  })
  it('data lama tanpa closings/inspections → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.closings).toEqual([])
    expect(d.inspections).toEqual([])
  })
  it('data lama tanpa plans/planItems → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: [], inspections: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.plans).toEqual([])
    expect(d.planItems).toEqual([])
  })
  it('data lama tanpa artifacts → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: [], inspections: [], plans: [], planItems: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.artifacts).toEqual([])
  })
  it('data lama tanpa anomalies → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: [], inspections: [], plans: [], planItems: [], artifacts: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.anomalies).toEqual([])
  })
  it('round-trip save/load memertahankan receipts & counters', () => {
    const d = loadData()
    saveData({ ...d, receipts: [{ id: 'r1', number: '001/X', numberSegments: { seq: 1, schoolCode: 'X', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 }, component: 'BBJ', amount: 1, amountInWords: 'satu', date: '2026-01-01', payerName: '', providerName: '', status: 'draft', lines: [] }], receiptCounters: [{ year: 2026, lastSeq: 9 }] })
    const back = loadData()
    expect(back.receipts).toHaveLength(1)
    expect(back.receiptCounters).toEqual([{ year: 2026, lastSeq: 9 }])
  })
})