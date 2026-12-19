import { describe, it, expect } from 'vitest'
import { parseTerbilang } from './terbilang'
import { rupiahTerbilang } from '../receipts'

describe('parseTerbilang (round-trip vs rupiahTerbilang)', () => {
  it('round-trip nilai tepi & besar', () => {
    for (const v of [0, 1, 10, 11, 19, 100, 1000, 1100, 21500, 250000, 1000000, 52137588, 236732832, 1000000000, 2000001]) {
      expect(parseTerbilang(rupiahTerbilang(v)), 'value ' + v).toBe(v)
    }
  })
  it('nol / kosong / bukan terbilang → 0 (aman, tidak melempar)', () => {
    expect(parseTerbilang('nol')).toBe(0)
    expect(parseTerbilang('')).toBe(0)
    expect(parseTerbilang('bukan terbilang')).toBe(0)
    expect(parseTerbilang('lima belas dolar')).toBe(15) // token asing di-skip, angka tetap terbaca
  })
  it('kasus spesifik: seratus/seribu/sebelas/sembilan belas', () => {
    expect(parseTerbilang('seratus')).toBe(100)
    expect(parseTerbilang('seribu')).toBe(1000)
    expect(parseTerbilang('sebelas')).toBe(11)
    expect(parseTerbilang('sembilan belas')).toBe(19)
    expect(parseTerbilang('dua ratus tiga puluh enam juta tujuh ratus tiga puluh dua ribu delapan ratus tiga puluh dua')).toBe(236732832)
  })
})