import type { Rule, Finding } from './finding'

/* ==========================================================================
   FASE 5 — R15: dedupe impor historis. Transaksi ekonomi yang sama dari dua
   sumber impor tidak boleh terhitung dua kali; importSource harus nilai dikenal.
   Tanpa data impor → 0 temuan. (Migrasi historis penuh = Fase 6.)
   ========================================================================== */

const KNOWN_IMPORT = new Set(['historical_import', 'migration', 'import'])

export const rulesImpor: Rule[] = [
  (ctx) => {
    const findings: Finding[] = []
    const imported = ctx.data.transactions.filter(t => t.importSource)
    // duplikat ekonomi: tanggal + amount + description sama dari dua sumber
    const groups = new Map<string, typeof imported>()
    for (const t of imported) {
      const key = `${t.date}::${t.amount}::${(t.description || '').trim().toLowerCase()}`
      const list = groups.get(key) || []
      list.push(t)
      groups.set(key, list)
    }
    for (const [, list] of groups) {
      if (list.length > 1) {
        findings.push({
          ruleCode: 'R15', severity: 'error',
          entityRefs: list.map(t => ({ type: 'transaction', id: t.id })),
          message: `Transaksi impor ganda (${list[0].date}, ${list[0].amount}, "${list[0].description}") terhitung ${list.length}×`,
          evidence: list.map(t => t.id + ':' + (t.importSource || '')).join(', '),
        })
      }
    }
    // importSource tak dikenal
    for (const t of imported) {
      if (!KNOWN_IMPORT.has(t.importSource as string)) {
        findings.push({
          ruleCode: 'R15', severity: 'warning',
          entityRefs: [{ type: 'transaction', id: t.id }],
          message: `Transaksi ${t.description}: importSource "${t.importSource}" bukan nilai dikenal (historical_import/migration/import)`,
          evidence: `importSource=${t.importSource}`,
        })
      }
    }
    return findings
  },
]