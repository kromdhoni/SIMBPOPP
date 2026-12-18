import {describe,it,expect} from 'vitest'
import {balance,rupiahInput,idr,sum,today,uid} from './format'
describe('perhitungan saldo',()=>{
 it('menambah penerimaan dan mengurangi pengeluaran posted',()=>expect(balance(100000,[{type:'income',amount:50000,status:'posted'},{type:'expense',amount:20000,status:'posted'}])).toBe(130000))
 it('mengabaikan draft dan void',()=>expect(balance(100000,[{type:'expense',amount:90000,status:'draft'},{type:'expense',amount:50000,status:'void'}])).toBe(100000))
 it('tanpa transaksi, saldo sama dengan saldo awal',()=>expect(balance(150000,[])).toBe(150000))
 it('bisa negatif jika pengeluaran posted melebihi saldo awal',()=>expect(balance(100000,[{type:'expense',amount:250000,status:'posted'}])).toBe(-150000))
})
describe('rupiahInput',()=>{
 it('membaca angka polos',()=>expect(rupiahInput('8450000')).toBe(8450000))
 it('membersihkan pemisah ribuan titik',()=>expect(rupiahInput('8.450.000')).toBe(8450000))
 it('membaca awalan "Rp " — Number("Rp 8.450.000") adalah NaN',()=>expect(rupiahInput('Rp 8.450.000')).toBe(8450000))
 it('string kosong bernilai 0',()=>expect(rupiahInput('')).toBe(0))
 it('null dan undefined bernilai 0',()=>{expect(rupiahInput(null as unknown as string)).toBe(0);expect(rupiahInput(undefined as unknown as string)).toBe(0)})
 it('tidak pernah negatif',()=>expect(rupiahInput('-5000')).toBe(0))
 it('mengambil digit dari string campuran',()=>expect(rupiahInput('12abc')).toBe(12))
 it('memakai nilai setelah trim spasi',()=>expect(rupiahInput('  8.450.000  ')).toBe(8450000))
})
describe('format idr',()=>{
 const norm=(s:string)=>s.replace(/\u00A0/g,' ')
 it('memformat nominal menjadi Rupiah tanpa desimal',()=>expect(norm(idr(8450000))).toBe('Rp 8.450.000'))
 it('memformat nol',()=>expect(norm(idr(0))).toBe('Rp 0'))
})
describe('sum',()=>{
 it('menjumlahkan deret angka',()=>expect(sum([1000,2000,3000])).toBe(6000))
 it('array kosong bernilai 0',()=>expect(sum([])).toBe(0))
})
describe('today dan uid',()=>{
 it('today berformat YYYY-MM-DD',()=>expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/))
 it('uid menghasilkan UUID v4',()=>expect(uid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i))
})