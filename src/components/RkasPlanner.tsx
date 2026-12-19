import { useMemo, useState } from 'react'
import type { BudgetPlan, BudgetPlanItem, Masters } from '../types'
import { idr } from '../lib/format'
import { buildTree, planTotal } from '../lib/rkas'

const STATUS_LABEL = { draft: 'Draft', submitted: 'Diajukan', approved: 'Ditujui', revoked: 'Dicabut' } as const
const STATUS_PILL = { draft: 'pill', submitted: 'pill orange', approved: 'pill green', revoked: 'pill red' } as const

export type RkasPlannerProps = {
  plans: BudgetPlan[]
  planItems: BudgetPlanItem[]
  masters: Masters
  year: number
  canEdit: boolean
  realizationOf: (budgetId: string) => number
}

/**
 * Tampilan planner RKAS berversi (Task 2: read-only).
 * CRUD item & alur status diaktifkan Task 3–4 via props yang menyusul.
 */
export function RkasPlanner({ plans, planItems, masters, year, realizationOf }: RkasPlannerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  // Hanya plan tahun anggaran aktif yang tampil (plan lintas tahun tidak bercampur).
  const sorted = useMemo(
    () => plans.filter(p => p.year === year)
      .sort((a, b) => (a.versionType === b.versionType ? a.approvedAt?.localeCompare(b.approvedAt || '') || 0 : a.versionType === 'awal' ? -1 : 1)),
    [plans, year],
  )
  const plan = sorted.find(p => p.id === selectedId) || sorted[0] || null
  const items = useMemo(() => plan ? planItems.filter(i => i.planId === plan.id) : [], [plan, planItems])
  const tree = useMemo(() => buildTree(items), [items])
  const total = planTotal(items)
  const stream = plan ? masters.streams.find(s => s.id === plan.streamId) : undefined
  const supersededBy = plan ? plans.filter(p => p.supersedesId === plan.id) : []

  if (!plan) return null

  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div>
          <h3>RKAS Berversi — {plan.versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'}{plan.semesterLabel ? ' · ' + plan.semesterLabel : ''} {plan.year}</h3>
          <p>
            {plan.format === 'official' ? 'Format resmi (kelompok 1.5/1.6)' : 'Format TW (1.1/1.3/1.4/1.5)'} ·
            {' '}stream: {stream?.name || plan.streamId} ·
            {' '}status: <span className={STATUS_PILL[plan.status]}>{STATUS_LABEL[plan.status]}</span>
            {supersededBy.length > 0 && <> · disupersed oleh: {supersededBy.map(p => p.versionType === 'awal' ? 'Awal' : 'Perubahan').join(', ')}</>}
          </p>
        </div>
        {sorted.length > 1 && (
          <div className="actions">
            <select value={plan.id} onChange={e => setSelectedId(e.target.value)} aria-label="Pilih plan">
              {sorted.map(p => (
                <option key={p.id} value={p.id}>
                  {p.versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'}{p.semesterLabel ? ' · ' + p.semesterLabel : ''} · {STATUS_LABEL[p.status]}{p.approvedAt ? ' · ' + p.approvedAt.slice(0, 10) : ''}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {plan.note && <p className="hint" style={{ marginBottom: 10 }}>{plan.note}</p>}

      {plan.signatoriesSnapshot.length > 0 && (
        <p className="hint" style={{ marginBottom: 10 }}>
          Penand tangan: {plan.signatoriesSnapshot.map(s => s.name + ' (' + s.role + (s.nip ? ', NIP ' + s.nip : '') + ')').join(' · ')}
        </p>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Uraian</th><th>Volume</th><th>Satuan</th><th className="money rule-left">H. Satuan</th>
              <th className="money">Jumlah</th><th className="money">Realisasi</th><th className="money">%</th><th>Lapor</th>
            </tr>
          </thead>
          <tbody>
            {tree.map((node, gi) => (
              <GroupRows key={node.group?.id || 'orphan' + gi} node={node} realizationOf={realizationOf} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid-two" style={{ marginTop: 10 }}>
        <div className="balance-box"><span>Total plan ({items.filter(i => i.level === 'item').length} item)</span><b>{idr(total)}</b></div>
        <div className="balance-box">
          <span>Pagu stream {stream ? '· ' + stream.name : ''}</span>
          <b>{stream ? idr(stream.totalAmount) : '—'}</b>
        </div>
      </div>
      {stream && (
        <p className="hint">Selisih total plan vs pagu: {idr(stream.totalAmount - total)}{stream.totalAmount - total < 0 ? ' (plan melebihi pagu — periksa)' : ''}</p>
      )}
    </section>
  )
}

function GroupRows({ node, realizationOf }: { node: ReturnType<typeof buildTree>[number]; realizationOf: (id: string) => number }) {
  const groupSum = node.items.reduce((s, i) => s + i.amount, 0)
  return (
    <>
      <tr style={{ background: 'var(--bg-soft, #f6f2ee)' }}>
        <td colSpan={4}><b>{node.group ? node.group.groupLabel : '(tanpa kelompok)'}</b></td>
        <td className="money rule-left"><b>{idr(groupSum)}</b></td>
        <td colSpan={3}></td>
      </tr>
      {node.items.map(i => {
        const used = realizationOf(i.id)
        const pct = i.amount ? (used / i.amount) * 100 : 0
        return (
          <tr key={i.id}>
            <td style={{ paddingLeft: 22 }}>{i.description}</td>
            <td>{i.volume}</td>
            <td>{i.unit}</td>
            <td className="money rule-left">{idr(i.unitPrice)}</td>
            <td className="money"><b>{idr(i.amount)}</b></td>
            <td className="money">{idr(used)}</td>
            <td className="money">{Math.round(pct)}%</td>
            <td><span className={i.reported ? 'pill green' : 'pill orange'}>{i.reported ? 'Sudah' : 'Belum'}</span></td>
          </tr>
        )
      })}
    </>
  )
}