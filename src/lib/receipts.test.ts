import { describe, it, expect } from 'vitest'
import { rupiahTerbilang, monthRoman, componentForTransaction, nextReceiptNumber, draftReceipt } from './receipts'
import type { Transaction, BudgetItem, Receipt } from '../types'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-12-01', type: 'expense', description: 'Uraian',
  category: 'Operasional', amount: 100000, method: 'Tunai', status: 'posted',
  createdAt: '', createdBy: 'u', ...o,
})
const budget = (o: Partial<BudgetItem> = {}): BudgetItem => ({
  id: 'b1', year: 2026, code: 'RKAS-001', component: 'c', description: 'd',
  volume: 1, unit: 'unit', unitPrice: 1, status: 'active', createdAt: '', ...o,
})
const rec = (seq: number, component: 'BBJ' | 'BM', month: string, year = 2026): Receipt => ({
  id: 'r' + seq, number: `${String(seq).padStart(3, '0')}/SMK-YPM14/BPOPP/${component}/${month}/${year}`,
  numberSegments: { seq, schoolCode: 'SMK-YPM14', program: 'BPOPP', component, monthRoman: month, year },
  component, amount: 0, amountInWords: '', date: `${year}-01-01`, payerName: '', providerName: '',
  status: 'draft', lines: [],
})

describe('rupiahTerbilang', () => {
  it('nilai tepi: nol, satuan, sepuluh, sebelas, seratus, seribu', () => {
    expect(rupiahTerbilang(0)).toBe('nol')
    expect(rupiahTerbilang(1)).toBe('satu')
    expect(rupiahTerbilang(10)).toBe('sepuluh')
    expect(rupiahTerbilang(11)).toBe('sebelas')
    expect(rupiahTerbilang(100)).toBe('seratus')
    expect(rupiahTerbilang(1000)).toBe('seribu')
  })
  it('gabungan ribuan/ratusan', () => {
    expect(rupiahTerbilang(1100)).toBe('seribu seratus')
    expect(rupiahTerbilang(21500)).toBe('dua puluh satu ribu lima ratus')
  })
  it('jutaan & miliaran', () => {
    expect(rupiahTerbilang(1000000)).toBe('satu juta')
    expect(rupiahTerbilang(1000000000)).toBe('satu miliar')
    expect(rupiahTerbilang(2000001)).toBe('dua juta satu')
  })
  it('angka nyata BKU 2026', () => {
    expect(rupiahTerbilang(236732832)).toBe('dua ratus tiga puluh enam juta tujuh ratus tiga puluh dua ribu delapan ratus tiga puluh dua')
    expect(rupiahTerbilang(52137588)).toBe('lima puluh dua juta seratus tiga puluh tujuh ribu lima ratus delapan puluh delapan')
  })
})

describe('monthRoman', () => {
  it('1..12 → I..XII', () => {
    expect([1, 4, 6, 9, 10, 12].map(monthRoman)).toEqual(['I', 'IV', 'VI', 'IX', 'X', 'XII'])
  })
  it('di luar 1..12 melempar', () => {
    expect(() => monthRoman(0)).toThrow(RangeError)
    expect(() => monthRoman(13)).toThrow(RangeError)
  })
})

describe('componentForTransaction', () => {
  it('kode belanja 5.2.3 (modal) → BM; 5.2.1/5.2.2 → BBJ', () => {
    expect(componentForTransaction(tx({ budgetId: 'b1' }), [budget({ id: 'b1', code: '5.2.3.2.8.0.1' })])).toBe('BM')
    expect(componentForTransaction(tx({ budgetId: 'b1' }), [budget({ id: 'b1', code: '5.2.2.2.7.0.1' })])).toBe('BBJ')
  })
  it('tanpa budgetId: heuristik kategori', () => {
    expect(componentForTransaction(tx({ category: 'Pengadaan Peralatan' }), [])).toBe('BM')
    expect(componentForTransaction(tx({ category: 'Belanja Bahan' }), [])).toBe('BBJ')
  })
})

describe('nextReceiptNumber', () => {
  it('kosong → 001 dengan segmen lengkap', () => {
    const r = nextReceiptNumber({ receipts: [], counters: [], year: 2026, date: '2026-12-05', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('001/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(r.segments).toEqual({ seq: 1, schoolCode: 'SMK-YPM14', program: 'BPOPP', component: 'BBJ', monthRoman: 'XII', year: 2026 })
  })
  it('SEQ global per tahun: lintas komponen & bulan', () => {
    const existing = [rec(1, 'BBJ', 'I'), rec(2, 'BM', 'I'), rec(3, 'BBJ', 'II')]
    const r = nextReceiptNumber({ receipts: existing, counters: [], year: 2026, date: '2026-03-10', component: 'BM', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('004/SMK-YPM14/BPOPP/BM/III/2026')
  })
  it('tahun berbeda mulai dari 001 lagi', () => {
    const existing = [rec(1, 'BBJ', 'I', 2025), rec(2, 'BBJ', 'II', 2025)]
    const r = nextReceiptNumber({ receipts: existing, counters: [], year: 2026, date: '2026-01-02', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('001/SMK-YPM14/BPOPP/BBJ/I/2026')
  })
  it('counter menang atas receipt: seq tertinggi dihapus → tidak dipakai ulang', () => {
    const r = nextReceiptNumber({ receipts: [], counters: [{ year: 2026, lastSeq: 5 }], year: 2026, date: '2026-06-01', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('006/SMK-YPM14/BPOPP/BBJ/VI/2026')
  })
  it('counter lebih kecil dari receipt yang ada → pakai max', () => {
    const r = nextReceiptNumber({ receipts: [rec(7, 'BBJ', 'III')], counters: [{ year: 2026, lastSeq: 2 }], year: 2026, date: '2026-06-01', component: 'BBJ', schoolCode: 'SMK-YPM14' })
    expect(r.number).toBe('008/SMK-YPM14/BPOPP/BBJ/VI/2026')
  })
})

describe('draftReceipt', () => {
  const txs = [tx({ id: 't1', amount: 150000, vendor: 'PT A', category: 'Belanja ATK' }), tx({ id: 't2', amount: 75000, vendor: 'PT A' }), tx({ id: 't3', amount: 25000, vendor: 'Toko B', category: 'Pengadaan Mebel' })]
  it('jumlah = Σ tx; baris per tx; terbilang cocok', () => {
    const r = draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' })
    expect(r.amount).toBe(250000)
    expect(r.amountInWords).toBe(rupiahTerbilang(250000))
    expect(r.lines).toHaveLength(3)
    expect(r.lines.map(l => l.subtotal)).toEqual([150000, 75000, 25000])
    expect(r.lines.every(l => l.transactionId)).toBe(true)
  })
  it('payerName default = vendor unik digabung " & "; bisa di-override', () => {
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' }).payerName).toBe('PT A & Toko B')
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14', payerName: 'Yayasan' }).payerName).toBe('Yayasan')
  })
  it('komponen default derivasi tx pertama; override menang', () => {
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' }).component).toBe('BBJ')
    expect(draftReceipt({ txs, budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14', component: 'BM' }).component).toBe('BM')
  })
  it('date default = today; nomor mengikuti date; status draft; id unik', () => {
    const r = draftReceipt({ txs, budgets: [], receipts: [rec(4, 'BBJ', 'XI')], counters: [], schoolCode: 'SMK-YPM14', date: '2026-12-20' })
    expect(r.date).toBe('2026-12-20')
    expect(r.numberSegments.monthRoman).toBe('XII')
    expect(r.number).toBe('005/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(r.status).toBe('draft')
    expect(r.id).toBeTruthy()
  })
  it('tx kosong → melempar', () => {
    expect(() => draftReceipt({ txs: [], budgets: [], receipts: [], counters: [], schoolCode: 'SMK-YPM14' })).toThrow()
  })
})