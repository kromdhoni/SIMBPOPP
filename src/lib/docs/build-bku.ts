import type { SchoolIdentity } from '../../types'
import type { BkuView } from '../ledger'
import { idr } from '../format'
import type { Audience, DocBody } from './types'
import { docKop } from './build-rkas'

/* ==========================================================================
   FASE 4b — BUILDER BKU (keputusan #10 plan; struktur §6).
   Seksi per bulan + SALDO SEBELUMNYA + NO BUKTI kuitansi + footer
   SALDO BANK/KAS/TOTAL; sig "KAB. JOMBANG, [tanggal]": Kepala Sekolah · Bendahara.
   ========================================================================== */

export function buildBkuDoc(view: BkuView, year: number, school: SchoolIdentity, audience: Audience): DocBody {
  const rows: (string | number)[][] = []
  for (const m of view.months) {
    rows.push(['BULAN ' + m.canonical.toUpperCase(), '', '', '', '', ''])
    rows.push(['', 'SALDO SEBELUMNYA', '', '', '', m.saldoAwal])
    for (const r of m.rows) rows.push([r.date, r.noBukti, r.uraian, r.penerimaan, r.pengeluaran, r.saldo])
    rows.push(['SALDO ' + m.canonical.toUpperCase(), '', '', m.income, m.expense, m.saldoAkhir])
    rows.push(['', '', '', '', '', ''])
  }
  return {
    kop: docKop(school, audience),
    title: 'BUKU KAS UMUM TAHUN ' + year,
    subtitle: school.schoolName + ' · ' + school.office,
    headers: ['TGL TRANSAKSI', 'NO BUKTI', 'URAIAN', 'PENERIMAAN', 'PENGELUARAN', 'SALDO'],
    rows,
    amountCols: [3, 4, 5],
    footer: [
      ['SALDO BANK', idr(view.bankBalance)],
      ['SALDO KAS', idr(view.cashBalance)],
      ['SALDO TOTAL', idr(view.totalBalance)],
    ],
    sig: {
      place: 'Kab. Jombang',
      dateLabel: '___________',
      columns: [{ role: 'Kepala Sekolah' }, { role: 'Bendahara' }],
    },
  }
}