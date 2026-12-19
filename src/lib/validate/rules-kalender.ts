import type { Rule, Finding } from './finding'
import { CASH_DAYS } from '../closing'

/* ==========================================================================
   FASE 5 — R11: hari pada narasi BAPK harus kalender NYATA (kelas R11:
   dokumen lama salah menulis "Selasa Tanggal Tiga Puluh Bulan Maret" padahal
   30 Maret 2026 = Senin). Narasi dibangkitkan dari tanggal, jadi ketidakcocokan
   hanya terjadi bila narasi diubah manual / tanggal bergeser.
   ========================================================================== */

export const rulesKalender: Rule[] = [
  (ctx) => {
    const findings: Finding[] = []
    for (const x of ctx.data.inspections) {
      const narr = x.narrative || ''
      // Cari nama hari (CASH_DAYS) yang muncul di narasi — robust terhadap placeholder
      // sumber "Pada hari ini Hari ini, Selasa ..." (kata pertama BUKAN nama hari).
      const claimed = CASH_DAYS.find(day => new RegExp('\\b' + day + '\\b').test(narr))
      if (!claimed) continue
      const d = new Date(x.inspectionDate + 'T00:00:00')
      if (Number.isNaN(d.getTime())) continue
      const actual = CASH_DAYS[d.getDay()]
      if (claimed !== actual) {
        findings.push({
          ruleCode: 'R11', severity: 'warning',
          entityRefs: [{ type: 'inspection', id: x.id }],
          message: `BAPK bulan ${x.month}: narasi menyebut "${claimed}" padahal ${x.inspectionDate} = ${actual}`,
          evidence: `claimed=${claimed} actual=${actual} date=${x.inspectionDate}`,
        })
      }
    }
    return findings
  },
]