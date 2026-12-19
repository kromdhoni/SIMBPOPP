import type { Rule, Finding } from './finding'
import { rupiahTerbilang } from '../receipts'

/* ==========================================================================
   FASE 5 — ATURAN KUITANSI: R1 (nomor unik), R3 (Σ=Jumlah=Terbilang), R4 (lunas≥tgl).
   Severity (keputusan user): R1 error, R3 error, R4 warning.
   ========================================================================== */

export const rulesKuitansi: Rule[] = [
  // R1 — nomor kuitansi (full string) unik per tahun; duplikat = error.
  (ctx) => {
    const byYear = new Map<string, typeof ctx.data.receipts>()
    for (const r of ctx.data.receipts) {
      const year = r.numberSegments?.year ?? (Number(r.number.slice(-4)) || ctx.year)
      const key = year + '::' + r.number
      const list = byYear.get(key) || []
      list.push(r)
      byYear.set(key, list)
    }
    const findings: Finding[] = []
    for (const [, group] of byYear) {
      if (group.length > 1) {
        findings.push({
          ruleCode: 'R1', severity: 'error',
          entityRefs: group.map(r => ({ type: 'receipt', id: r.id })),
          message: `Nomor kuitansi ${group[0].number} dipakai ${group.length}× (harus unik per tahun)`,
          evidence: group.map(r => r.id).join(', '),
        })
      }
    }
    return findings
  },

  // R3 — Σ(lines.subtotal) === amount DAN amountInWords === rupiahTerbilang(amount).
  (ctx) => {
    const findings: Finding[] = []
    for (const r of ctx.data.receipts) {
      const sumLines = (r.lines || []).reduce((s, l) => s + l.subtotal, 0)
      if (sumLines !== r.amount) {
        findings.push({
          ruleCode: 'R3', severity: 'error',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: Σ baris ${sumLines} ≠ Jumlah ${r.amount}`,
          evidence: `sum=${sumLines} amount=${r.amount}`,
        })
      }
      if (r.amountInWords !== rupiahTerbilang(r.amount)) {
        findings.push({
          ruleCode: 'R3', severity: 'error',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: terbilang tidak cocok dengan jumlah ${r.amount}`,
          evidence: `words="${r.amountInWords}" expected="${rupiahTerbilang(r.amount)}"`,
        })
      }
    }
    return findings
  },

  // R4 — settleDate ≥ date (pelunasan tidak sebelum tanggal kuitansi).
  (ctx) => {
    const findings: Finding[] = []
    for (const r of ctx.data.receipts) {
      if (r.settleDate && r.settleDate < r.date) {
        findings.push({
          ruleCode: 'R4', severity: 'warning',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: tanggal lunas ${r.settleDate} sebelum tanggal kuitansi ${r.date}`,
          evidence: `date=${r.date} settleDate=${r.settleDate}`,
        })
      }
    }
    return findings
  },
]