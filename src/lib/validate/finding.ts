import type { AppData, Masters, RuleCode } from '../../types'
import type { BkuView } from '../ledger'
import { rulesKuitansi } from './rules-kuitansi'
import { rulesLedger } from './rules-ledger'
import { rulesLintas } from './rules-lintas'
import { rulesKalender } from './rules-kalender'
import { rulesImpor } from './rules-impor'

/* ==========================================================================
   FASE 5 — ORKESTRATOR VALIDASI.
   Aturan = fungsi murni (ctx) => Finding[]. MENANDAI, tidak pernah memperbaiki
   data. Deterministik: data sama → temuan sama (dedupKey stabil).
   ========================================================================== */

export type Finding = {
  ruleCode: RuleCode
  severity: 'info' | 'warning' | 'error'
  entityRefs: { type: string; id: string }[]
  message: string
  evidence: string
}

export type ValidateCtx = { data: AppData; masters: Masters; year: number; bku: BkuView }

export type Rule = (ctx: ValidateCtx) => Finding[]

/** Registri aturan lengkap R1–R15. */
export const ALL_RULES: Rule[] = [...rulesKuitansi, ...rulesLedger, ...rulesLintas, ...rulesKalender, ...rulesImpor]

/** Kunci dedup stabil: ruleCode + entityRefs (terurut) + message. */
export function dedupKey(f: Finding): string {
  return `${f.ruleCode}|${f.entityRefs.map(e => e.type + ':' + e.id).sort().join(',')}|${f.message}`
}

/** Jalankan seluruh aturan → daftar temuan (urut registri). */
export function runValidation(ctx: ValidateCtx): Finding[] {
  return ALL_RULES.flatMap(r => r(ctx))
}