import type { Rule, Finding } from './finding'
import { monthRoman } from '../receipts'

/* ==========================================================================
   FASE 5 — ATURAN LEDGER/RKAS: R2 (sufiks periode), R5 (honor dobel),
   R6 (celah data), R7 (varian ejaan kategori), R8 (realisasi > pagu).
   Severity (keputusan user): R8 error; R2/R5/R6 warning; R7 info.
   ========================================================================== */

const ROMAN_MONTH = (date: string): string | null => {
  const m = Number(date?.slice(5, 7))
  if (!Number.isInteger(m) || m < 1 || m > 12) return null
  return monthRoman(m)
}

export const rulesLedger: Rule[] = [
  // R2 — sufiks bulan romawi vs tanggal; segmen komponen vs field component; segmen kosong.
  (ctx) => {
    const findings: Finding[] = []
    for (const r of ctx.data.receipts) {
      const seg = r.numberSegments
      if (!seg) continue
      const expected = ROMAN_MONTH(r.date)
      if (expected && seg.monthRoman !== expected) {
        findings.push({
          ruleCode: 'R2', severity: 'warning',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: sufiks bulan ${seg.monthRoman} ≠ bulan tanggal ${r.date} (${expected})`,
          evidence: `monthRoman=${seg.monthRoman} date=${r.date}`,
        })
      }
      if (seg.component && r.component && seg.component !== r.component) {
        findings.push({
          ruleCode: 'R2', severity: 'warning',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: segmen komponen ${seg.component} ≠ Komponen Pembiayaan ${r.component}`,
          evidence: `seg=${seg.component} field=${r.component}`,
        })
      }
      if (!seg.schoolCode) {
        findings.push({
          ruleCode: 'R2', severity: 'warning',
          entityRefs: [{ type: 'receipt', id: r.id }],
          message: `Kuitansi ${r.number}: segmen kode sekolah kosong pada nomor`,
          evidence: `number=${r.number}`,
        })
      }
    }
    return findings
  },

  // R5 — honor periode sama (periodMonth + vendor + tahun) tidak dobel.
  (ctx) => {
    const findings: Finding[] = []
    const groups = new Map<string, typeof ctx.data.transactions>()
    for (const t of ctx.data.transactions) {
      if (t.periodMonth === undefined || t.status !== 'posted') continue
      const key = `${t.year}::${t.periodMonth}::${(t.vendor || '').trim().toLowerCase()}`
      const list = groups.get(key) || []
      list.push(t)
      groups.set(key, list)
    }
    for (const [, list] of groups) {
      if (list.length > 1) {
        findings.push({
          ruleCode: 'R5', severity: 'warning',
          entityRefs: list.map(t => ({ type: 'transaction', id: t.id })),
          message: `Honor periode sama (${list[0].periodMonth}) vendor "${list[0].vendor || '—'}" tercatat ${list.length}×`,
          evidence: list.map(t => t.id + ':' + t.amount).join(', '),
        })
      }
    }
    return findings
  },

  // R6 — celah data: amount NaN/negatif pada tx posted; saldo BKU NaN.
  (ctx) => {
    const findings: Finding[] = []
    for (const t of ctx.data.transactions) {
      if (t.status !== 'posted') continue
      if (!Number.isFinite(t.amount) || t.amount < 0) {
        findings.push({
          ruleCode: 'R6', severity: 'warning',
          entityRefs: [{ type: 'transaction', id: t.id }],
          message: `Transaksi ${t.description}: nominal tidak valid (${t.amount})`,
          evidence: `amount=${String(t.amount)}`,
        })
      }
    }
    for (const m of ctx.bku.months) {
      if (!Number.isFinite(m.saldoAwal) || !Number.isFinite(m.saldoAkhir)) {
        findings.push({
          ruleCode: 'R6', severity: 'warning',
          entityRefs: [{ type: 'bku', id: String(m.month) }],
          message: `BKU bulan ${m.month}: saldo tidak terhitung (NaN)`,
          evidence: `saldoAwal=${String(m.saldoAwal)} saldoAkhir=${String(m.saldoAkhir)}`,
        })
      }
    }
    return findings
  },

  // R7 — kategori tx memakai ALIAS master (varian ejaan) → info.
  (ctx) => {
    const findings: Finding[] = []
    const cats = ctx.masters.categories || []
    for (const t of ctx.data.transactions) {
      if (t.status !== 'posted') continue
      const cat = (t.category || '').trim().toLowerCase()
      if (!cat) continue
      for (const c of cats) {
        const isAlias = (c.aliases || []).some(a => a.trim().toLowerCase() === cat)
        const isCanonical = c.canonicalCode.toLowerCase() === cat || c.label.trim().toLowerCase() === cat
        if (isAlias && !isCanonical) {
          findings.push({
            ruleCode: 'R7', severity: 'info',
            entityRefs: [{ type: 'transaction', id: t.id }],
            message: `Kategori "${t.category}" adalah varian ejaan alias ${c.canonicalCode} (${c.label})`,
            evidence: `category=${t.category} aliasOf=${c.canonicalCode}`,
          })
          break
        }
      }
    }
    return findings
  },

  // R8 — realisasi per item RKAS > pagu item (level 'item', budgetId tertaut).
  (ctx) => {
    const findings: Finding[] = []
    const posted = ctx.data.transactions.filter(t => t.status === 'posted' && t.year === ctx.year)
    for (const item of ctx.data.planItems) {
      if (item.level !== 'item') continue
      const realization = posted.filter(t => t.budgetId === item.id).reduce((s, t) => s + t.amount, 0)
      if (realization > item.amount) {
        findings.push({
          ruleCode: 'R8', severity: 'error',
          entityRefs: [{ type: 'budget_plan_item', id: item.id }],
          message: `Realisasi "${item.description}" ${realization} melebihi pagu ${item.amount}`,
          evidence: `realisasi=${realization} pagu=${item.amount} selisih=${realization - item.amount}`,
        })
      }
    }
    return findings
  },
]