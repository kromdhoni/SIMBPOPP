import { useState } from 'react'
import { Plus, Check, Clipboard, Pencil, Trash2, GitBranch } from 'lucide-react'
import type { BudgetItem, BudgetPlan, BudgetPlanItem, Masters } from '../types'
import { idr } from '../lib/format'
import { Empty, SearchBox, type SortResult } from '../components/ui'
import { RkasPlanner, PlanFormModal } from '../components/RkasPlanner'

export type RkasPageProps = {
  sort: SortResult<BudgetItem>
  query: string; onQuery: (v: string) => void
  canEdit: boolean
  realizationOf: (budgetId: string) => number
  onToggleReported: (id: string, reported: boolean) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onAdd: () => void
  // Fase 4a: RKAS berversi — plan ada → planner; tidak ada → list legacy + migrasi.
  plans: BudgetPlan[]
  planItems: BudgetPlanItem[]
  masters: Masters
  year: number
  onMigrate: () => void
  onCreatePlan: (plan: BudgetPlan) => void
  onSavePlanItem: (item: BudgetPlanItem, action: 'CREATE' | 'UPDATE', detail: string) => void
  onDeletePlanItem: (item: BudgetPlanItem) => void
  onAddGroup: (group: BudgetPlanItem) => void
  onTogglePlanItemReported: (item: BudgetPlanItem, reported: boolean) => void
  onTransitionPlan: (plan: BudgetPlan, to: BudgetPlan['status'], detail: string) => void
  onCreatePerubahan: (source: BudgetPlan) => void
  onGenerateRkas: (plan: BudgetPlan, format: 'pdf' | 'xlsx', audience: import('../lib/docs/types').Audience) => void
}

export function RkasPage({
  sort, query, onQuery, canEdit, realizationOf, onToggleReported, onEdit, onDelete, onAdd,
  plans, planItems, masters, year, onMigrate,
  onCreatePlan, onSavePlanItem, onDeletePlanItem, onAddGroup, onTogglePlanItemReported,
  onTransitionPlan, onCreatePerubahan, onGenerateRkas,
}: RkasPageProps) {
  const [showPlanForm, setShowPlanForm] = useState(false)
  if (plans.length > 0) {
    return (
      <RkasPlanner plans={plans} planItems={planItems} masters={masters} year={year} canEdit={canEdit}
        realizationOf={realizationOf}
        onCreatePlan={onCreatePlan} onSavePlanItem={onSavePlanItem} onDeletePlanItem={onDeletePlanItem}
        onAddGroup={onAddGroup} onToggleReported={onTogglePlanItemReported}
        onTransitionPlan={onTransitionPlan} onCreatePerubahan={onCreatePerubahan}
        onGenerateRkas={onGenerateRkas} />
    )
  }
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Rencana Kegiatan dan Anggaran Sekolah</h3><p>Master komponen dapat disesuaikan dengan juknis resmi.</p></div>
        <div className="actions">
          {canEdit && (
            <button className="btn ghost" onClick={() => setShowPlanForm(true)} title="Buat plan RKAS berversi dari nol (draft)">
              <GitBranch size={16} /> Buat plan baru
            </button>
          )}
          {canEdit && sort.sorted.length > 0 && (
            <button className="btn ghost" onClick={onMigrate} title="Ubah list flat menjadi plan berversi (awal/perubahan); ID item dipertahankan">
              Migrasi ke RKAS berversi
            </button>
          )}
          {canEdit && (
            <button className="btn primary" onClick={onAdd}>
              <Plus size={16} /> Tambah item
            </button>
          )}
        </div>
      </div>
      {showPlanForm && (
        <PlanFormModal masters={masters} year={year}
          onSubmit={p => { onCreatePlan(p); setShowPlanForm(false) }}
          onClose={() => setShowPlanForm(false)} />
      )}
      <SearchBox value={query} onChange={onQuery} placeholder="Cari kode, komponen, atau uraian RKAS..." />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {sort.th('code', 'Kode')}{sort.th('component', 'Komponen')}{sort.th('description', 'Uraian')}{sort.th('volume', 'Volume')}
              {sort.th('unitPrice', 'Harga satuan', 'money rule-left')}{sort.th('pagu', 'Pagu', 'money')}
              {sort.th('realisasi', 'Realisasi', 'money')}{sort.th('sisa', 'Sisa', 'money')}{sort.th('pct', '%', 'money')}
              <th>Lapor</th><th style={{ width: 110, textAlign: 'center' }}>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {sort.sorted.map(b => {
              const total = b.volume * b.unitPrice
              const used = realizationOf(b.id)
              const pct = total ? (used / total) * 100 : 0
              return (
                <tr key={b.id}>
                  <td>{b.code}</td>
                  <td>{b.component}</td>
                  <td><b>{b.description}</b></td>
                  <td>{b.volume} {b.unit}</td>
                  <td className="money rule-left">{idr(b.unitPrice)}</td>
                  <td className="money"><b>{idr(total)}</b></td>
                  <td className="money">{idr(used)}</td>
                  <td className="money">{idr(total - used)}</td>
                  <td className="money">{Math.round(pct)}%</td>
                  <td>
                    <span className={b.reported ? 'pill green' : 'pill orange'}>{b.reported ? 'Sudah' : 'Belum'}</span>
                    {canEdit && (
                      <button className="icon-btn" title={b.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                        onClick={() => onToggleReported(b.id, !b.reported)}
                        style={{ color: b.reported ? '#3E6B57' : '#8A5A16' }}>
                        {b.reported ? <Check size={14} /> : <Clipboard size={14} />}
                      </button>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="icon-btn" title="Edit" onClick={() => onEdit(b.id)}><Pencil size={14} /></button>
                    {canEdit && (
                      <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                        onClick={() => onDelete(b.id)}><Trash2 size={14} /></button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!sort.sorted.length && <Empty text={query ? 'Tidak ada item RKAS yang cocok dengan pencarian.' : 'Belum ada item RKAS untuk tahun ini.'} />}
      </div>
    </section>
  )
}