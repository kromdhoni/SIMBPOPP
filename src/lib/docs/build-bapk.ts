import type { SchoolIdentity, CashInspection } from '../../types'
import { MONTH_NAMES } from '../ledger'
import type { Audience, DocBody } from './types'
import { docKop } from './build-rkas'

/* ==========================================================================
   FASE 4b — BUILDER BAPK (keputusan #12 plan; struktur §2.6/§6).
   Narasi terpilang (subtitle); pihak; baris a–g; sig Pemeriksa ·
   Bendahara Pengeluaran Pembantu. Nilai = snapshot dokumen (bukan hitung ulang).
   ========================================================================== */

export function buildBapkDoc(x: CashInspection, school: SchoolIdentity, audience: Audience): DocBody {
  const rows: (string | number)[][] = [
    ['a. Uang Tunai', x.cash],
    ['b. Saldo Bank', x.bankBalance],
    ['c. Uang Muka Kegiatan', x.activityAdvance],
    ['d. Pajak Belum Setor', x.taxUnpaid],
    ['e. SALDO Menurut KAS', x.balancePerCash],
    ['f. SALDO Menurut BKU', x.balancePerBku],
    ['g. Selisih', x.difference],
  ]
  return {
    kop: docKop(school, audience),
    title: 'BERITA ACARA PEMERIKSAAN KAS BULAN ' + MONTH_NAMES[x.month - 1].toUpperCase() + ' ' + x.year,
    subtitle: x.narrative,
    fields: [
      { label: 'Pemeriksa', value: x.inspector },
      { label: 'Bendahara', value: x.treasurer },
      { label: 'Tanggal Pemeriksaan', value: x.inspectionDate },
    ],
    headers: ['BAGIAN', 'NILAI (Rp)'],
    rows,
    amountCols: [1],
    sig: {
      place: school.city,
      dateLabel: x.inspectionDate,
      columns: [
        { role: 'Pemeriksa', name: x.signatureSnapshot?.inspector || x.inspector },
        { role: 'Bendahara Pengeluaran Pembantu', name: x.signatureSnapshot?.treasurer || x.treasurer },
      ],
    },
  }
}