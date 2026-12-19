import type { Rule, Finding } from './finding'
import { pickDecrees } from '../closing'
import { accountTypeFor } from '../ledger'

/* ==========================================================================
   FASE 5 — ATURAN LINTAS DOKUMEN: R9 (konsistensi), R10 (bank tanpa entri),
   R12 (identitas penand tangan), R13 (SK bendahara cover), R14 (BAPK ≥ SK periksa).
   Severity (keputusan user): semua warning.
   ========================================================================== */

export const rulesLintas: Rule[] = [
  // R9 — BAPK.balancePerBku vs saldoAkhir BkuView; RPK.total vs BAPK.balancePerCash; rantai RPK.
  (ctx) => {
    const findings: Finding[] = []
    for (const x of ctx.data.inspections) {
      const m = ctx.bku.months.find(mm => mm.month === x.month)
      if (m && x.balancePerBku !== m.saldoAkhir) {
        findings.push({
          ruleCode: 'R9', severity: 'warning',
          entityRefs: [{ type: 'inspection', id: x.id }],
          message: `BAPK bulan ${x.month}: Saldo Menurut BKU ${x.balancePerBku} ≠ saldo akhir BKU ${m.saldoAkhir}`,
          evidence: `bapk=${x.balancePerBku} bku=${m.saldoAkhir}`,
        })
      }
      const c = ctx.data.closings.find(cc => cc.month === x.month && cc.year === x.year)
      if (c && c.total !== x.balancePerCash) {
        findings.push({
          ruleCode: 'R9', severity: 'warning',
          entityRefs: [{ type: 'closing', id: c.id }, { type: 'inspection', id: x.id }],
          message: `RPK vs BAPK bulan ${x.month}: total RPK ${c.total} ≠ Saldo Menurut KAS BAPK ${x.balancePerCash}`,
          evidence: `rpk=${c.total} bapkKas=${x.balancePerCash}`,
        })
      }
    }
    // rantai penutupan RPK
    for (const c of ctx.data.closings) {
      if (!c.previousClosingDate) continue
      const prev = ctx.data.closings.find(cc => cc.year === c.year && cc.month === c.month - 1)
      if (prev && prev.closingDate !== c.previousClosingDate) {
        findings.push({
          ruleCode: 'R9', severity: 'warning',
          entityRefs: [{ type: 'closing', id: c.id }],
          message: `RPK bulan ${c.month}: "penutupan yang lalu" ${c.previousClosingDate} ≠ penutupan bulan ${c.month - 1} (${prev.closingDate})`,
          evidence: `prevClaimed=${c.previousClosingDate} prevActual=${prev.closingDate}`,
        })
      }
    }
    return findings
  },

  // R10 — saldo bank antar-closing turun tanpa entri bank (pengeluaran/transfer akun bank) di bulan itu.
  (ctx) => {
    const findings: Finding[] = []
    const sorted = [...ctx.data.closings].filter(c => c.year === ctx.year).sort((a, b) => a.month - b.month)
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1], cur = sorted[i]
      if (cur.bankBalance < prev.bankBalance) {
        const ym = `${cur.year}-${String(cur.month).padStart(2, '0')}`
        const bankExpense = ctx.data.transactions.some(t =>
          t.status === 'posted' && t.type === 'expense' && t.date.slice(0, 7) === ym &&
          accountTypeFor(t, ctx.masters.accounts) === 'bank')
        if (!bankExpense) {
          findings.push({
            ruleCode: 'R10', severity: 'warning',
            entityRefs: [{ type: 'closing', id: cur.id }],
            message: `Saldo bank bulan ${cur.month} turun (${prev.bankBalance} → ${cur.bankBalance}) tanpa entri bank sepadan`,
            evidence: `prev=${prev.bankBalance} cur=${cur.bankBalance} bulan=${ym}`,
          })
        }
      }
    }
    return findings
  },

  // R12 — nama penand tangan vs master (canonical+variants); rangkap kepala+pemeriksa = info.
  (ctx) => {
    const findings: Finding[] = []
    const officials = ctx.masters.officials || []
    const known = new Set<string>()
    for (const o of officials) {
      known.add(o.names.canonical.trim().toLowerCase())
      for (const v of o.names.variants || []) known.add(v.trim().toLowerCase())
    }
    const names: { name: string; ref: { type: string; id: string } }[] = []
    for (const c of ctx.data.closings) names.push({ name: c.closingOfficer, ref: { type: 'closing', id: c.id } })
    for (const x of ctx.data.inspections) {
      names.push({ name: x.inspector, ref: { type: 'inspection', id: x.id } })
      names.push({ name: x.treasurer, ref: { type: 'inspection', id: x.id } })
    }
    for (const r of ctx.data.receipts) {
      for (const a of r.approverSnapshot || []) names.push({ name: a.name, ref: { type: 'receipt', id: r.id } })
    }
    for (const p of ctx.data.plans) {
      for (const s of p.signatoriesSnapshot || []) names.push({ name: s.name, ref: { type: 'budget_plan', id: p.id } })
    }
    for (const { name, ref } of names) {
      const n = (name || '').trim().toLowerCase()
      if (n && !known.has(n)) {
        findings.push({
          ruleCode: 'R12', severity: 'warning',
          entityRefs: [ref],
          message: `Nama penand tangan "${name}" tidak dikenal di Master Data (canonical/varian)`,
          evidence: `name=${name}`,
        })
      }
    }
    // rangkap jabatan kepala_sekolah + pemeriksa → info
    for (const o of officials) {
      const roles = new Set(o.positions.map(p => p.role))
      if (roles.has('kepala_sekolah') && roles.has('pemeriksa')) {
        findings.push({
          ruleCode: 'R12', severity: 'info',
          entityRefs: [{ type: 'official', id: o.id }],
          message: `${o.names.canonical} merangkap jabatan Kepala Sekolah + Pemeriksa Kas (ditandai, bukan diblokir)`,
          evidence: `roles=kepala_sekolah,pemeriksa`,
        })
      }
    }
    return findings
  },

  // R13 — SK pengangkatan bendahara harus cover tanggal dokumen (closing/inspection/receipt signed-settled).
  (ctx) => {
    const findings: Finding[] = []
    const check = (date: string | undefined, ref: { type: string; id: string }, label: string) => {
      if (!date) return
      const p = pickDecrees(ctx.masters.decrees || [], date)
      if (!p.treasurer) {
        findings.push({
          ruleCode: 'R13', severity: 'warning',
          entityRefs: [ref],
          message: `${label} tanggal ${date}: tidak ada SK bendahara yang berlaku`,
          evidence: `date=${date}`,
        })
      }
    }
    for (const c of ctx.data.closings) check(c.closingDate, { type: 'closing', id: c.id }, 'RPK')
    for (const x of ctx.data.inspections) check(x.inspectionDate, { type: 'inspection', id: x.id }, 'BAPK')
    for (const r of ctx.data.receipts) if (r.status !== 'draft') check(r.date, { type: 'receipt', id: r.id }, 'Kuitansi')
    return findings
  },

  // R14 — tanggal BAPK ≥ tanggal SK pemeriksaan (BAPK sebelum SK terbit = anomali).
  (ctx) => {
    const findings: Finding[] = []
    const inskDecrees = (ctx.masters.decrees || [])
      .filter(d => d.kind === 'pemeriksaan_kas' && d.date)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
    const earliest = inskDecrees[0]
    if (!earliest?.date) return findings
    for (const x of ctx.data.inspections) {
      if (x.inspectionDate < earliest.date) {
        findings.push({
          ruleCode: 'R14', severity: 'warning',
          entityRefs: [{ type: 'inspection', id: x.id }],
          message: `BAPK bulan ${x.month} tanggal ${x.inspectionDate} sebelum SK pemeriksaan terbit (${earliest.date}, ${earliest.number})`,
          evidence: `inspectionDate=${x.inspectionDate} skDate=${earliest.date}`,
        })
      }
    }
    return findings
  },
]