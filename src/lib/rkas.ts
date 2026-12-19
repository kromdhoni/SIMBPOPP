import type { BudgetItem, Official, ActivityCategory, BudgetPlan, BudgetPlanItem, BudgetPlanSignatory } from '../types'
import { uid } from './format'

/* ==========================================================================
   FASE 4a — RKAS BERSVERSI (BudgetPlan / BudgetPlanItem).
   Prinsip: BudgetItem lama TIDAK dihapus; plan = lapisan terpisah.
   Migrasi eksplisit atas aksi user; ID item DIPERTAHANKAN agar realisasi
   transaksi (Transaction.budgetId) tetap tertaut.
   ========================================================================== */

/** Pohon plan: group (opsional) → item-item anaknya, mengikuti urutan kemunculan. */
export type PlanTreeNode = { group?: BudgetPlanItem; items: BudgetPlanItem[] }

const NOTE_MIGRASI = 'Migrasi dari RKAS 2026 — penand tangan dokumen asli: Nur Said, S.Pd (Kepala Sekolah, historis) & Eko Redjo Sunariyanto (Kepala Cabang Dinas). Snapshot pejabat aktual dikosongkan (bukti §3.1). Alokasi TW diisi di planner.'

/**
 * Migrasi BudgetItem → BudgetPlan 'awal' approved (keputusan #2 plan Fase 4a):
 * - 1 group per komponen unik (urutan kemunculan);
 * - item: id ASLI dipertahankan, parentItemId = group komponen, categoryId
 *   dari kecocokan canonicalCode master kategori dalam teks komponen;
 * - plan approved TAPI signatoriesSnapshot kosong + note provenans (bukti historis).
 */
export function migrateBudgetItems(a: {
  budgets: BudgetItem[]; year: number; streamId: string; categories: ActivityCategory[]
}): { plan: BudgetPlan; items: BudgetPlanItem[] } {
  const plan: BudgetPlan = {
    id: uid(), year: a.year, streamId: a.streamId, format: 'official', versionType: 'awal',
    status: 'approved', approvedAt: new Date().toISOString(),
    signatoriesSnapshot: [], note: NOTE_MIGRASI,
  }
  const items: BudgetPlanItem[] = []
  const groupByComponent = new Map<string, BudgetPlanItem>()
  for (const b of a.budgets) {
    let group = groupByComponent.get(b.component)
    if (!group) {
      group = {
        id: uid(), planId: plan.id, level: 'group', groupLabel: b.component,
        description: '', volume: 0, unit: '', unitPrice: 0, amount: 0,
        allocations: [], reported: false,
      }
      groupByComponent.set(b.component, group)
      items.push(group)
    }
    items.push({
      id: b.id, // ID dipertahankan — realisasi budgetId tidak putus
      planId: plan.id, parentItemId: group.id, level: 'item',
      categoryId: a.categories.find(c => (b.component || '').includes(c.canonicalCode))?.id,
      description: b.description, volume: b.volume, unit: b.unit, unitPrice: b.unitPrice,
      amount: b.volume * b.unitPrice,
      allocations: [], reported: b.reported ?? false, importSource: 'migration',
    })
  }
  return { plan, items }
}

/**
 * Pohon plan: kelompokkan item per parentItemId; urutan group = kemunculan
 * pertama di array; item yatim (parent tak dikenal / tanpa parent) →
 * kelompok '(tanpa kelompok)' di akhir.
 */
export function buildTree(items: BudgetPlanItem[]): PlanTreeNode[] {
  const groups = items.filter(i => i.level === 'group')
  const orphans = items.filter(i => i.level !== 'group' && !items.some(g => g.id === i.parentItemId))
  const tree: PlanTreeNode[] = []
  for (const g of groups) {
    tree.push({ group: g, items: items.filter(i => i.level !== 'group' && i.parentItemId === g.id) })
  }
  if (orphans.length) tree.push({ group: undefined, items: orphans })
  return tree
}

/** Σ alokasi TW (untuk peringatan vs jumlah item — bukan blokir). */
export function allocSum(allocations: { tw: number; amount: number }[]): number {
  return allocations.reduce((s, x) => s + x.amount, 0)
}

/** Total plan = Σ amount item level 'item' (group tidak ikut). */
export function planTotal(items: BudgetPlanItem[]): number {
  return items.filter(i => i.level === 'item').reduce((s, i) => s + i.amount, 0)
}

/** Transisi status plan yang sah (keputusan #4 plan Fase 4a). */
export const PLAN_TRANSITIONS: Record<BudgetPlan['status'], BudgetPlan['status'][]> = {
  draft: ['submitted'],
  submitted: ['approved', 'draft'],
  approved: ['revoked'],
  revoked: [],
}

export function canTransition(from: BudgetPlan['status'], to: BudgetPlan['status']): boolean {
  return PLAN_TRANSITIONS[from].includes(to)
}

const SIGNATORY_ROLES: { role: Official['positions'][number]['role']; label: string }[] = [
  { role: 'kepala_cabang', label: 'Kepala Cabang Dinas' },
  { role: 'kepala_sekolah', label: 'Kepala Sekolah' },
  { role: 'bendahara_bopp', label: 'Bendahara BPOPP' },
]

/**
 * Snapshot penand tangan untuk pengesahan plan BARU (keputusan #3):
 * per peran kepala_cabang → kepala_sekolah → bendahara_bopp, prioritas
 * terverifikasi → menunggu_sk (historis TIDAK diambil otomatis);
 * peran tanpa kandidat → omit dari snapshot.
 */
export function snapshotSignatories(officials: Official[]): BudgetPlanSignatory[] {
  const snap: BudgetPlanSignatory[] = []
  for (const { role, label } of SIGNATORY_ROLES) {
    const candidates = officials.flatMap(o => o.positions.filter(p => p.role === role).map(p => ({ o, p })))
    const pickd = candidates.find(c => c.p.verification === 'terverifikasi') || candidates.find(c => c.p.verification === 'menunggu_sk')
    if (pickd) snap.push({ role: label, name: pickd.o.names.canonical, nip: pickd.o.nip })
  }
  return snap
}