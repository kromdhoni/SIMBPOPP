import type { SchoolIdentity, Anomaly } from '../../types'
import type { Audience, DocBody } from './types'
import { docKop } from './build-rkas'

/* ==========================================================================
   FASE 5 — BUILDER DAFTAR ANOMALI (ekspor antrean temuan R1–R15, §8.9).
   Kolom: Kode · Severity · Pesan · Bukti · Status · Terdeteksi.
   ========================================================================== */

const SEV_LABEL = { error: 'ERROR', warning: 'PERINGATAN', info: 'INFO' } as const
const STATUS_LABEL = { open: 'Terbuka', reviewed: 'Ditinjau', exempted: 'Dikecualikan', fixed: 'Diperbaiki' } as const

export function buildAnomaliDoc(anomalies: Anomaly[], school: SchoolIdentity, audience: Audience, year: number): DocBody {
  const rows = anomalies.map(a => [
    a.ruleCode,
    SEV_LABEL[a.severity],
    a.message,
    a.evidence,
    STATUS_LABEL[a.status],
    a.detectedAt.slice(0, 10),
  ])
  return {
    kop: docKop(school, audience),
    title: 'DAFTAR ANOMALI PEMBUKUAN ' + year,
    subtitle: (school.office || '') + ' · ' + anomalies.length + ' temuan',
    headers: ['KODE', 'SEVERITY', 'PESAN', 'BUKTI', 'STATUS', 'TERDETEKSI'],
    rows,
    sig: {
      place: school.city,
      dateLabel: '___________',
      columns: [{ role: 'Bendahara BPOPP' }, { role: 'Kepala Sekolah' }],
    },
  }
}