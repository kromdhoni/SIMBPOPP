import { describe, it, expect } from 'vitest'
import { txStreamId, accountTypeFor, buildBku } from './ledger'
import type { Transaction, Account, Receipt } from '../types'

const tx = (o: Partial<Transaction> = {}): Transaction => ({
  id: o.id || 't1', year: 2026, date: '2026-12-01', type: 'expense', description: 'Uraian',
  category: 'Operasional', amount: 100000, method: 'Tunai', status: 'posted',
  createdAt: '', createdBy: 'u', ...o,
})
const acc = (o: Partial<Account> = {}): Account => ({ id: 'a1', streamId: 'main', type: 'bank', name: 'Bank', openingBalance: 0, ...o })
const receiptNo = (n: string): Receipt => ({
  id: 'r1', number: n, numberSegments: { seq: 1, schoolCode: 'S', program: 'BPOPP', component: 'BBJ', monthRoman: 'I', year: 2026 },
  component: 'BBJ', amount: 0, amountInWords: '', date: '2026-01-01', payerName: '', providerName: '', status: 'draft', lines: [],
})

describe('derivasi legacy', () => {
  it('txStreamId: tanpa streamId → main; eksplisit → sesuai', () => {
    expect(txStreamId(tx())).toBe('main')
    expect(txStreamId(tx({ streamId: 'legacy-52jt' }))).toBe('legacy-52jt')
  })
  it('accountTypeFor: accountId resolve; fallback method Tunai→cash, selain itu bank', () => {
    const accounts = [acc({ id: 'ab', type: 'bank' }), acc({ id: 'ak', type: 'cash' })]
    expect(accountTypeFor(tx({ accountId: 'ak' }), accounts)).toBe('cash')
    expect(accountTypeFor(tx({ accountId: 'ab' }), accounts)).toBe('bank')
    expect(accountTypeFor(tx({ method: 'Tunai' }), accounts)).toBe('cash')
    expect(accountTypeFor(tx({ method: 'Transfer' }), accounts)).toBe('bank')
    expect(accountTypeFor(tx({ accountId: 'tidak-ada' }), accounts)).toBe('cash') // fallback aman
  })
})

describe('buildBku', () => {
  const accounts = [acc({ id: 'ab', type: 'bank' }), acc({ id: 'ak', type: 'cash' })]
  it('bulan terpisah + rantai SALDO SEBELUMNYA', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-11-02', type: 'income', amount: 500000 }), tx({ id: '2', date: '2026-11-20', type: 'expense', amount: 200000 }), tx({ id: '3', date: '2026-12-05', type: 'expense', amount: 100000 })],
      accounts, receipts: [], openingBalance: 50000,
    })
    expect(v.months).toHaveLength(2)
    expect(v.months[0].saldoAwal).toBe(50000)   // openingBalance → sisi kas (keputusan #7)
    expect(v.months[0].saldoAkhir).toBe(350000)
    expect(v.months[1].saldoAwal).toBe(350000)  // rantai antar-bulan
    expect(v.months[1].saldoAkhir).toBe(250000)
    expect(v.totalBalance).toBe(250000)
  })
  it('transfer berpasangan: TOTAL saldo tak berubah, komposisi bank/kas bergeser', () => {
    const pair = 'p1'
    const v = buildBku({
      txs: [
        tx({ id: 'b', date: '2026-12-01', type: 'expense', amount: 1000000, method: 'Transfer', accountId: 'ab', transferKind: 'bank_to_cash', pairId: pair, category: 'Transfer Internal' }),
        tx({ id: 'k', date: '2026-12-01', type: 'income', amount: 1000000, method: 'Transfer', accountId: 'ak', transferKind: 'bank_to_cash', pairId: pair, category: 'Transfer Internal' }),
      ],
      accounts, receipts: [], openingBalance: 0,
    })
    expect(v.totalBalance).toBe(0)
    expect(v.bankBalance).toBe(-1000000)
    expect(v.cashBalance).toBe(1000000)
  })
  it('NO BUKTI: receiptId → nomor kuitansi; fallback receiptNo', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-12-01', receiptId: 'r1', receiptNo: 'LAMA' }), tx({ id: '2', date: '2026-12-02', receiptNo: 'BUK-9' })],
      accounts, receipts: [receiptNo('001/SMK-YPM14/BPOPP/BBJ/XII/2026')], openingBalance: 0,
    })
    expect(v.months[0].rows[0].noBukti).toBe('001/SMK-YPM14/BPOPP/BBJ/XII/2026')
    expect(v.months[0].rows[1].noBukti).toBe('BUK-9')
  })
  it('hanya posted + filter stream + filter rentang tanggal', () => {
    const v = buildBku({
      txs: [tx({ id: '1', date: '2026-12-01', amount: 100, type: 'income' }), tx({ id: '2', date: '2026-12-02', amount: 200, status: 'void' }), tx({ id: '3', date: '2026-12-03', amount: 300, streamId: 'legacy-52jt' }), tx({ id: '4', date: '2027-01-01', amount: 400 })],
      accounts, receipts: [], openingBalance: 0, streamId: 'main', from: '2026-12-01', to: '2026-12-31',
    })
    expect(v.months[0].rows).toHaveLength(1)
    expect(v.totalBalance).toBe(100)
  })
  it('openingBalance akun bank masuk bankBalance; cash + AppData.openingBalance', () => {
    const v = buildBku({
      txs: [], accounts: [acc({ id: 'ab', type: 'bank', openingBalance: 7000 }), acc({ id: 'ak', type: 'cash', openingBalance: 3000 })],
      receipts: [], openingBalance: 500,
    })
    expect(v.bankBalance).toBe(7000)
    expect(v.cashBalance).toBe(3500) // 3000 akun + 500 pengaturan
    expect(v.totalBalance).toBe(10500)
  })
})