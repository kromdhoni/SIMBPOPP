import {describe,it,expect} from 'vitest'
import {balance} from './format'
describe('perhitungan saldo',()=>{
 it('menambah penerimaan dan mengurangi pengeluaran posted',()=>expect(balance(100000,[{type:'income',amount:50000,status:'posted'},{type:'expense',amount:20000,status:'posted'}])).toBe(130000))
 it('mengabaikan draft dan void',()=>expect(balance(100000,[{type:'expense',amount:90000,status:'draft'},{type:'expense',amount:50000,status:'void'}])).toBe(100000))
})
