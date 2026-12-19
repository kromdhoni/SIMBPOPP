import type { Receipt, SchoolIdentity } from '../../types'
import type { Audience, DocBody, DocSigBlock } from './types'
import { docKop } from './build-rkas'

/* ==========================================================================
   FASE 4b — BUILDER KUITANSI (keputusan #13 plan Fase 4b; struktur §6).
   Form: NO. BKU/HAL · Komponen Pembiayaan · Jenis Kegiatan · Terima dari ·
   Terbilang (#...#) · Untuk Pembayaran (baris) · Jumlah; blok sah 3 kolom.
   DOCX = draft editable; PDF = arsip final (keputusan user #4).
   ========================================================================== */

export type KuitansiApprovers = { kepala?: string; bendahara?: string; penyedia?: string }

const STATUS_LABEL = { draft: 'Draft', signed: 'Ditandatangani', settled: 'Lunas' } as const

export function sigKuitansi(approvers: KuitansiApprovers, city: string, dateLabel: string): DocSigBlock {
  return {
    place: city,
    dateLabel,
    columns: [
      { role: 'Setuju dibayar (Kepala)', name: approvers.kepala },
      { role: 'Lunas dibayar tgl (Bendahara BPOPP)', name: approvers.bendahara },
      { role: 'Penyedia/Yang Menerima', name: approvers.penyedia },
    ],
  }
}

export function buildKuitansiDoc(
  receipt: Receipt,
  approvers: KuitansiApprovers,
  audience: Audience,
  school: SchoolIdentity,
): DocBody {
  const statusValue = STATUS_LABEL[receipt.status] + (receipt.settleDate ? ' · ' + receipt.settleDate : '')
  const fields = [
    { label: 'NO. KUITANSI', value: receipt.number },
    { label: 'TANGGAL', value: receipt.date },
    { label: 'KOMPONEN PEMBIAYAAN', value: receipt.component },
    { label: 'TERIMA DARI', value: receipt.payerName || '—' },
    { label: 'TERBILANG', value: '#' + receipt.amountInWords + '#' },
    { label: 'STATUS', value: statusValue },
  ]
  const rows: (string | number)[][] = receipt.lines.map(l => [l.description, l.qty, l.unitPrice, l.subtotal])
  rows.push(['JUMLAH', '', '', receipt.amount])
  return {
    kop: docKop(school, audience),
    title: 'KUITANSI BPOPP',
    subtitle: school.schoolName + ' · ' + school.office,
    fields,
    headers: ['URAIAN', 'QTY', 'H.SATUAN', 'SUBTOTAL'],
    rows,
    amountCols: [2, 3],
    sig: sigKuitansi(approvers, school.city, receipt.date),
    note: receipt.status === 'draft' ? 'Draft — penand tangan terisi saat pengesahan/pelunasan.' : undefined,
  }
}