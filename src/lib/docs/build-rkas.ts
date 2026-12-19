import type { SchoolIdentity, BudgetPlan, BudgetPlanItem, Masters } from '../../types'
import { buildTree, planTotal } from '../rkas'
import type { Audience, DocBody, DocSigBlock } from './types'

/* ==========================================================================
   FASE 4b — BUILDER RKAS (keputusan #4/#5/#6/#9 plan Fase 4b).
   Kop per audience; blok sah 3 kolom (§6); snapshot penand tangan dari plan —
   snapshot KOSONG (plan migrasi) → nama kosong, TIDAK mengarang; note plan
   (provenans) diteruskan apa adanya.
   ========================================================================== */

/** Kop dokumen per audience (§6): dinas = kop resmi lengkap; internal = kop sekolah. */
export function docKop(school: SchoolIdentity, audience: Audience): string[][] {
  if (audience === 'dinas') {
    return [
      [school.authority],
      [school.office],
      ['BPOPP SMK YPM 14 SUMOBITO'],
      ['Kode Sekolah: ' + school.schoolCode],
    ]
  }
  return [
    [school.schoolName],
    [school.office],
    ['Kota ' + school.city],
  ]
}

const SIG_ROLES = ['Kepala Cabang Dinas', 'Kepala Sekolah', 'Bendahara Dana BPOPP'] as const

/**
 * Blok sah RKAS (§6): 3 kolom. Nama+NIP dari plan.signatoriesSnapshot bila ada;
 * snapshot kosong → kolom peran tanpa nama (garis tanda tangan), tidak mengarang.
 * Pemetaan snapshot: 'Bendahara BPOPP' (label snapshotSignatories) → kolom 'Bendahara Dana BPOPP'.
 */
export function sigRkas(plan: BudgetPlan, city: string): DocSigBlock {
  const snap = plan.signatoriesSnapshot || []
  const findSnap = (colRole: string) =>
    snap.find(s => s.role === colRole || (colRole === 'Bendahara Dana BPOPP' && s.role === 'Bendahara BPOPP'))
  return {
    place: city,
    dateLabel: plan.approvedAt ? plan.approvedAt.slice(0, 10) : '___________',
    lead: 'Telah Di Verifikasi Dan Di Sahkan Oleh:',
    columns: SIG_ROLES.map(role => {
      const s = findSnap(role)
      return { role, name: s?.name, nip: s?.nip }
    }),
  }
}

/**
 * DocBody RKAS: tabel URAIAN·VOLUME·SATUAN·H.SATUAN·JUMLAH dengan baris kelompok
 * (subtotal) + item (indent) + TOTAL = planTotal (§6 + keputusan #9).
 */
export function buildRkasDoc(plan: BudgetPlan, items: BudgetPlanItem[], masters: Masters, audience: Audience): DocBody {
  const tree = buildTree(items)
  const rows: (string | number)[][] = []
  for (const node of tree) {
    const label = node.group ? node.group.groupLabel! : '(tanpa kelompok)'
    const subtotal = node.items.reduce((s, i) => s + i.amount, 0)
    rows.push([label, '', '', '', subtotal])
    for (const i of node.items) {
      rows.push(['  ' + i.description, i.volume, i.unit, i.unitPrice, i.amount])
    }
  }
  rows.push(['TOTAL', '', '', '', planTotal(items)])

  const versionLabel = plan.versionType === 'awal' ? 'RKAS Awal' : 'Versi Perubahan'
  return {
    kop: docKop(masters.school, audience),
    title: 'RENCANA KEGIATAN DAN ANGGARAN SEKOLAH ' + versionLabel.toUpperCase() + (plan.semesterLabel ? ' · ' + plan.semesterLabel.toUpperCase() : '') + ' TAHUN ' + plan.year,
    subtitle: (plan.format === 'official' ? 'Format resmi (kelompok 1.5/1.6)' : 'Format TW (1.1/1.3/1.4/1.5)') + ' · Stream: ' + (masters.streams.find(s => s.id === plan.streamId)?.name || plan.streamId),
    headers: ['URAIAN', 'VOLUME', 'SATUAN', 'H.SATUAN', 'JUMLAH'],
    rows,
    amountCols: [3, 4],
    sig: sigRkas(plan, masters.school.city),
    note: plan.note,
  }
}