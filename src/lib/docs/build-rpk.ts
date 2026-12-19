import type { SchoolIdentity, CashClosing } from '../../types'
import { MONTH_NAMES } from '../ledger'
import { idr } from '../format'
import type { Audience, DocBody } from './types'
import { docKop } from './build-rkas'

/* ==========================================================================
   FASE 4b — BUILDER RPK (keputusan #11 plan; struktur §2.5/§6).
   a–e; "Terdiri Dari" pecahan+logam+bank+muka+pajak → JUMLAH/TOTAL;
   Perbedaan+penjelasan; sig BENDAHARA PENGELUARAN PEMBANTU BPOPP.
   ========================================================================== */

export function buildRpkDoc(c: CashClosing, school: SchoolIdentity, audience: Audience): DocBody {
  const rows: (string | number)[][] = [
    ['Tanggal Penutupan Kas', '', c.closingDate],
    ['Tanggal Penutupan Yang Lalu', '', c.previousClosingDate || '—'],
    ['Nama Penutup Kas', '', c.closingOfficer],
    ['a. Jumlah Penerimaan', '', c.receiptsTotal],
    ['b. Jumlah Pengeluaran', '', c.expensesTotal],
    ['c. Saldo BKU (a − b)', '', c.bkuBalance],
    ['d. Saldo Kas', '', c.cashBalance],
    ['e. Selisih', '', c.difference],
    ['— TERDIRI DARI —', '', ''],
  ]
  for (const p of c.paper) {
    rows.push([String(p.denom), String(p.count), p.denom * p.count])
  }
  rows.push(['Uang Logam', '', c.coins])
  rows.push(['Saldo Bank', '', c.bankBalance])
  rows.push(['Uang Muka Kegiatan', '', c.activityAdvance])
  rows.push(['Pajak Belum Setor', '', c.taxUnpaid])
  rows.push(['JUMLAH KERTAS', '', c.paperTotal])
  rows.push(['TOTAL', '', c.total])
  rows.push(['PERBEDAAN', '', c.difference])
  if (c.differenceExplanation) rows.push(['Penjelasan Perbedaan', c.differenceExplanation, ''])

  return {
    kop: docKop(school, audience),
    title: 'REGISTRASI PENUTUPAN KAS BULAN ' + MONTH_NAMES[c.month - 1].toUpperCase() + ' ' + c.year,
    subtitle: 'BPOPP ' + school.schoolName,
    headers: ['URAIAN / PECAHAN', 'LEMBAR', 'JUMLAH (Rp)'],
    rows,
    amountCols: [2],
    sig: {
      place: school.city,
      dateLabel: c.closingDate,
      columns: [{ role: 'BENDAHARA PENGELUARAN PEMBANTU BPOPP ' + school.schoolName, name: c.closingOfficer }],
    },
    note: c.difference !== 0 ? 'Perbedaan ' + idr(c.difference) + (c.differenceExplanation ? ': ' + c.differenceExplanation : '') : undefined,
  }
}