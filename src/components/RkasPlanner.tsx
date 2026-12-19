import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Pencil, Trash2, Check, Clipboard, GitBranch, Send, ShieldCheck, Undo2, CopySlash, Ban, Download } from 'lucide-react'
import type { BudgetPlan, BudgetPlanItem, Masters } from '../types'
import { idr, uid, rupiahInput } from '../lib/format'
import { buildTree, planTotal, allocSum, canTransition, snapshotSignatories } from '../lib/rkas'
import type { Audience } from '../lib/docs/types'
import { Field } from './ui'

const STATUS_LABEL = { draft: 'Draft', submitted: 'Diajukan', approved: 'Ditujui', revoked: 'Dicabut' } as const
const STATUS_PILL = { draft: 'pill', submitted: 'pill orange', approved: 'pill green', revoked: 'pill red' } as const
const MONTH_NAMES_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export type RkasPlannerProps = {
  plans: BudgetPlan[]
  planItems: BudgetPlanItem[]
  masters: Masters
  year: number
  canEdit: boolean
  realizationOf: (budgetId: string) => number
  onCreatePlan: (plan: BudgetPlan) => void
  onSavePlanItem: (item: BudgetPlanItem, action: 'CREATE' | 'UPDATE', detail: string) => void
  onDeletePlanItem: (item: BudgetPlanItem) => void
  onAddGroup: (group: BudgetPlanItem) => void
  onToggleReported: (item: BudgetPlanItem, reported: boolean) => void
  onTransitionPlan: (plan: BudgetPlan, to: BudgetPlan['status'], detail: string) => void
  onCreatePerubahan: (source: BudgetPlan) => void
  onGenerateRkas: (plan: BudgetPlan, format: 'pdf' | 'xlsx', audience: Audience) => void
}

type ItemForm = {
  id?: string
  description: string
  volume: string
  unit: string
  unitPrice: string
  categoryId: string
  expenseCodeId: string
  parentItemId: string   // group id ('' = tanpa kelompok)
  allocTw: string[]      // 4 slot (official)
  allocMonth: string[]   // 12 slot (tw)
}

type GroupForm = { label: string }

/**
 * Modal buat plan RKAS — dipakai RkasPlanner (empty state) DAN RkasPage (panel legacy),
 * sehingga plan bisa dibuat dari nol tanpa harus migrasi dulu. Guard 'satu awal per
 * (tahun, stream)' ditangani App.createPlan (satu sumber).
 */
export function PlanFormModal({ masters, year, onSubmit, onClose }: {
  masters: Masters
  year: number
  onSubmit: (plan: BudgetPlan) => void
  onClose: () => void
}) {
  const [streamId, setStreamId] = useState(masters.streams.find(s => s.status === 'active')?.id || 'main')
  const [versionType, setVersionType] = useState<'awal' | 'perubahan'>('awal')
  const [semesterLabel, setSemesterLabel] = useState('')
  const s = masters.streams.find(x => x.id === streamId)
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Buat plan RKAS">
        <div className="modal-head">
          <h2>Buat plan RKAS {year}</h2>
          <button className="icon-btn" aria-label="Tutup" onClick={onClose}>×</button>
        </div>
        <label>Aliran dana</label>
        <select value={streamId} onChange={e => setStreamId(e.target.value)}>
          {masters.streams.filter(x => x.status === 'active').map(x => (
            <option key={x.id} value={x.id}>{x.name} · {x.rkasFormat === 'official' ? 'format resmi' : 'format TW'}</option>
          ))}
        </select>
        <label>Jenis versi</label>
        <select value={versionType} onChange={e => setVersionType(e.target.value as 'awal' | 'perubahan')}>
          <option value="awal">Awal</option>
          <option value="perubahan">Perubahan</option>
        </select>
        <Field label="Label semester (opsional, tampilan saja)" value={semesterLabel} onChange={setSemesterLabel} />
        <button className="btn primary full" onClick={() => onSubmit({
          id: uid(), year, streamId, format: s?.rkasFormat || 'official', versionType,
          status: 'draft', signatoriesSnapshot: [],
          semesterLabel: semesterLabel.trim() || undefined,
        })}>Buat plan draft</button>
        <button className="btn ghost full" onClick={onClose}>Batal</button>
      </div>
    </div>
  )
}

/**
 * Tampilan planner RKAS berversi (Task 2 read-only + Task 3 CRUD draft + alokasi).
 * Alur status (submit/sahkan/perubahan/cabut) diaktifkan Task 4.
 */
export function RkasPlanner({
  plans, planItems, masters, year, canEdit, realizationOf,
  onCreatePlan, onSavePlanItem, onDeletePlanItem, onAddGroup, onToggleReported,
  onTransitionPlan, onCreatePerubahan, onGenerateRkas,
}: RkasPlannerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [audience, setAudience] = useState<Audience>('internal')
  const [itemForm, setItemForm] = useState<ItemForm | null>(null)
  const [groupForm, setGroupForm] = useState<GroupForm | null>(null)
  const [showPlanForm, setShowPlanForm] = useState(false)
  const [approvePreview, setApprovePreview] = useState<BudgetPlan | null>(null)

  // Hanya plan tahun anggaran aktif yang tampil (plan lintas tahun tidak bercampur).
  const sorted = useMemo(
    () => plans.filter(p => p.year === year)
      .sort((a, b) => (a.versionType === b.versionType ? a.approvedAt?.localeCompare(b.approvedAt || '') || 0 : a.versionType === 'awal' ? -1 : 1)),
    [plans, year],
  )
  const plan = sorted.find(p => p.id === selectedId) || sorted[0] || null
  const items = useMemo(() => plan ? planItems.filter(i => i.planId === plan.id) : [], [plan, planItems])
  const tree = useMemo(() => buildTree(items), [items])
  const groups = useMemo(() => items.filter(i => i.level === 'group'), [items])
  const total = planTotal(items)
  const stream = plan ? masters.streams.find(s => s.id === plan.streamId) : undefined
  const supersededBy = plan ? plans.filter(p => p.supersedesId === plan.id) : []
  const isDraft = plan?.status === 'draft'

  // Plan baru dibuat (migrasi/perubahan) → otomatis terpilih (App selalu prepend).
  const prevPlanCount = useRef(plans.length)
  useEffect(() => {
    if (plans.length > prevPlanCount.current) setSelectedId(plans[0]?.id ?? null)
    prevPlanCount.current = plans.length
  }, [plans])

  /* ---- transisi status (Task 4) ---- */
  const planLabel = (p: BudgetPlan) => `Plan ${p.versionType === 'awal' ? 'Awal' : 'Perubahan'} ${p.year}`
  const doTransition = (to: BudgetPlan['status']) => {
    if (!plan) return
    if (to === 'approved') { setApprovePreview(plan); return }
    if (to === 'revoked' && !confirm('Cabut ' + planLabel(plan) + '? Plan read-only permanen; versi perubahan dapat dibuat dari plan approved.')) return
    onTransitionPlan(plan, to, planLabel(plan) + ' → ' + STATUS_LABEL[to])
  }
  const confirmApprove = () => {
    if (!approvePreview) return
    const snap = snapshotSignatories(masters.officials)
    onTransitionPlan(approvePreview, 'approved', planLabel(approvePreview) + ' disahkan · ' + snap.length + ' penand tangan')
    setApprovePreview(null)
  }

  /* ---- editor item ---- */
  const openItem = (existing?: BudgetPlanItem) => {
    if (!plan) return
    setItemForm(existing ? {
      id: existing.id, description: existing.description, volume: String(existing.volume),
      unit: existing.unit, unitPrice: String(existing.unitPrice),
      categoryId: existing.categoryId || '', expenseCodeId: existing.expenseCodeId || '',
      parentItemId: existing.parentItemId || '',
      allocTw: [1, 2, 3, 4].map(tw => String(existing.allocations.find(x => x.tw === tw)?.amount || '')),
      allocMonth: Array.from({ length: 12 }, (_, i) => String(existing.monthAllocations?.find(x => x.month === i + 1)?.amount || '')),
    } : {
      description: '', volume: '1', unit: 'unit', unitPrice: '',
      categoryId: '', expenseCodeId: '', parentItemId: groups[0]?.id || '',
      allocTw: ['', '', '', ''], allocMonth: Array.from({ length: 12 }, () => ''),
    })
  }

  const saveItem = () => {
    if (!itemForm || !plan) return
    const description = itemForm.description.trim()
    const volume = Math.max(1, Math.floor(Number(itemForm.volume) || 1))
    const unitPrice = rupiahInput(itemForm.unitPrice)
    if (!description || unitPrice <= 0) return alert('Uraian dan harga satuan wajib diisi.')
    const allocations = plan.format === 'official'
      ? itemForm.allocTw.map((v, i) => ({ tw: i + 1, amount: rupiahInput(v) })).filter(x => x.amount > 0)
      : []
    const monthAllocations = plan.format === 'tw'
      ? itemForm.allocMonth.map((v, i) => ({ month: i + 1, amount: rupiahInput(v) })).filter(x => x.amount > 0)
      : undefined
    const item: BudgetPlanItem = {
      id: itemForm.id || uid(), planId: plan.id,
      parentItemId: itemForm.parentItemId || undefined, level: 'item',
      categoryId: itemForm.categoryId || undefined, expenseCodeId: itemForm.expenseCodeId || undefined,
      description, volume, unit: itemForm.unit.trim() || 'unit', unitPrice,
      amount: volume * unitPrice, allocations, monthAllocations,
      reported: itemForm.id ? (items.find(i => i.id === itemForm.id)?.reported ?? false) : false,
      importSource: itemForm.id ? items.find(i => i.id === itemForm.id)?.importSource : undefined,
    }
    onSavePlanItem(item, itemForm.id ? 'UPDATE' : 'CREATE', item.description + ' · ' + idr(item.amount))
    setItemForm(null)
  }

  const saveGroup = () => {
    if (!groupForm || !plan) return
    const label = groupForm.label.trim()
    if (!label) return alert('Label kelompok wajib diisi.')
    onAddGroup({
      id: uid(), planId: plan.id, level: 'group', groupLabel: label,
      description: '', volume: 0, unit: '', unitPrice: 0, amount: 0,
      allocations: [], reported: false,
    })
    setGroupForm(null)
  }

  if (!plan) {
    return (
      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>RKAS Berversi</h3><p>Belum ada plan RKAS tahun {year}.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => setShowPlanForm(true)}>
                <Plus size={16} /> Buat plan baru
              </button>
            </div>
          )}
        </div>
        {showPlanForm && (
          <PlanFormModal masters={masters} year={year}
            onSubmit={p => { onCreatePlan(p); setShowPlanForm(false) }}
            onClose={() => setShowPlanForm(false)} />
        )}
      </section>
    )
  }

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
        <div className="actions">
          {canEdit && (
            <>
              {canTransition(plan.status, 'submitted') && (
                <button className="btn ghost" onClick={() => doTransition('submitted')} title="Ajukan plan untuk pengesahan"><Send size={15} /> Ajukan</button>
              )}
              {canTransition(plan.status, 'approved') && (
                <button className="btn primary" onClick={() => doTransition('approved')} title="Sahkan plan (snapshot penand tangan dari Master Data)"><ShieldCheck size={15} /> Sahkan</button>
              )}
              {plan.status === 'submitted' && (
                <button className="btn ghost" onClick={() => doTransition('draft')} title="Kembalikan ke draft"><Undo2 size={15} /> Kembalikan</button>
              )}
              {plan.status === 'approved' && (
                <button className="btn ghost" onClick={() => onCreatePerubahan(plan)} title="Salin plan menjadi versi perubahan (draft); plan ini tetap approved"><CopySlash size={15} /> Buat versi perubahan</button>
              )}
              {canTransition(plan.status, 'revoked') && (
                <button className="btn ghost" onClick={() => doTransition('revoked')} title="Cabut plan (read-only permanen)"><Ban size={15} /> Cabut</button>
              )}
            </>
          )}
          {isDraft && canEdit && (
            <>
              <button className="btn ghost" onClick={() => setGroupForm({ label: '' })}><GitBranch size={15} /> Kelompok</button>
              <button className="btn primary" onClick={() => openItem()}><Plus size={16} /> Tambah item</button>
            </>
          )}
          {/* Generator dokumen (Fase 4b) — unduh = read-only, semua role boleh. */}
          <select value={audience} onChange={e => setAudience(e.target.value as Audience)} aria-label="Audience dokumen" title="Varian audience (§6)">
            <option value="internal">Internal</option>
            <option value="dinas">Dinas</option>
          </select>
          <button className="btn ghost" onClick={() => onGenerateRkas(plan, 'pdf', audience)} title="Unduh PDF (arsip final)"><Download size={15} /> PDF</button>
          <button className="btn ghost" onClick={() => onGenerateRkas(plan, 'xlsx', audience)} title="Unduh XLSX"><Clipboard size={15} /> XLSX</button>
          {sorted.length > 1 && (
            <select value={plan.id} onChange={e => setSelectedId(e.target.value)} aria-label="Pilih plan">
              {sorted.map(p => (
                <option key={p.id} value={p.id}>
                  {p.versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'}{p.semesterLabel ? ' · ' + p.semesterLabel : ''} · {STATUS_LABEL[p.status]}
                </option>
              ))}
            </select>
          )}
        </div>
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
              {isDraft && canEdit && <th style={{ width: 90, textAlign: 'center' }}>Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {tree.map((node, gi) => (
              <GroupRows key={node.group?.id || 'orphan' + gi} node={node} realizationOf={realizationOf}
                isDraft={isDraft && canEdit} onEditItem={openItem} onDeleteItem={onDeletePlanItem}
                onToggleReported={onToggleReported} />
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

      {/* ---- modal item ---- */}
      {itemForm && plan && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setItemForm(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={itemForm.id ? 'Edit item' : 'Tambah item'} style={{ maxWidth: 620 }}>
            <div className="modal-head">
              <h2>{itemForm.id ? 'Edit item' : 'Tambah item'} — {plan.versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'} {year}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setItemForm(null)}>×</button>
            </div>
            <Field label="Uraian" value={itemForm.description}
              onChange={v => setItemForm(f => f && ({ ...f, description: v }))} />
            <div className="grid-two">
              <Field label="Volume" type="number" value={itemForm.volume}
                onChange={v => setItemForm(f => f && ({ ...f, volume: v }))} />
              <Field label="Satuan" value={itemForm.unit}
                onChange={v => setItemForm(f => f && ({ ...f, unit: v }))} />
            </div>
            <Field label="Harga satuan (Rp)" value={itemForm.unitPrice}
              onChange={v => setItemForm(f => f && ({ ...f, unitPrice: v }))} />
            <div className="grid-two">
              <div>
                <label>Kategori kegiatan</label>
                <select value={itemForm.categoryId} onChange={e => setItemForm(f => f && ({ ...f, categoryId: e.target.value }))}>
                  <option value="">— tidak ditentukan —</option>
                  {masters.categories.map(c => <option key={c.id} value={c.id}>{c.canonicalCode} · {c.label}</option>)}
                </select>
              </div>
              <div>
                <label>Kode belanja</label>
                <select value={itemForm.expenseCodeId} onChange={e => setItemForm(f => f && ({ ...f, expenseCodeId: e.target.value }))}>
                  <option value="">— tidak ditentukan —</option>
                  {masters.expenseCodes.map(c => <option key={c.id} value={c.id}>{c.code} · {c.label}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label>Kelompok induk</label>
              <select value={itemForm.parentItemId} onChange={e => setItemForm(f => f && ({ ...f, parentItemId: e.target.value }))}>
                <option value="">— tanpa kelompok —</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.groupLabel}</option>)}
              </select>
            </div>

            <h4 style={{ margin: '12px 0 6px' }}>Alokasi {plan.format === 'official' ? 'Triwulan (TW)' : 'Bulan'}</h4>
            <div className="grid-two">
              {plan.format === 'official'
                ? itemForm.allocTw.map((v, i) => (
                    <Field key={i} label={'TW' + (i + 1)} value={v}
                      onChange={nv => setItemForm(f => f && ({ ...f, allocTw: f.allocTw.map((x, j) => j === i ? nv : x) }))} />
                  ))
                : itemForm.allocMonth.map((v, i) => (
                    <Field key={i} label={MONTH_NAMES_ID[i]} value={v}
                      onChange={nv => setItemForm(f => f && ({ ...f, allocMonth: f.allocMonth.map((x, j) => j === i ? nv : x) }))} />
                  ))}
            </div>
            {(() => {
              const amount = Math.max(1, Math.floor(Number(itemForm.volume) || 1)) * rupiahInput(itemForm.unitPrice)
              const sum = plan.format === 'official'
                ? allocSum(itemForm.allocTw.map((v, i) => ({ tw: i + 1, amount: rupiahInput(v) })))
                : (itemForm.allocMonth.reduce((s, v) => s + rupiahInput(v), 0))
              const sisa = amount - sum
              return (
                <p className="hint" style={{ marginTop: 6 }}>
                  {sum > amount
                    ? <b style={{ color: '#A33A2B' }}>Alokasi melebihi jumlah ({idr(sum)} &gt; {idr(amount)}) — periksa (tidak memblokir).</b>
                    : sisa === 0 && sum > 0
                      ? <b style={{ color: '#3E6B57' }}>Alokasi pas ({idr(sum)}).</b>
                      : <>Alokasi {idr(sum)} dari {idr(amount)} — sisa {idr(sisa)}.</>}
                </p>
              )
            })()}

            <button className="btn primary full" onClick={saveItem}>Simpan item</button>
            <button className="btn ghost full" onClick={() => setItemForm(null)}>Batal</button>
          </div>
        </div>
      )}

      {/* ---- pratinjau pengesahan (snapshot penand tangan) ---- */}
      {approvePreview && (() => {
        const snap = snapshotSignatories(masters.officials)
        const roles = ['Kepala Cabang Dinas', 'Kepala Sekolah', 'Bendahara BPOPP']
        const missing = roles.filter(r => !snap.some(s => s.role === r))
        return (
          <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setApprovePreview(null) }}>
            <div className="modal" role="dialog" aria-modal="true" aria-label="Pratinjau pengesahan">
              <div className="modal-head">
                <h2>Sahkan {planLabel(approvePreview)}</h2>
                <button className="icon-btn" aria-label="Tutup" onClick={() => setApprovePreview(null)}>×</button>
              </div>
              <p className="hint">Snapshot penand tangan diambil dari Master Data saat pengesahan (prioritas terverifikasi → menunggu SK; historis tidak diambil otomatis).</p>
              {snap.map(s => (
                <div className="mini-row" key={s.role}><span>{s.role}</span><b>{s.name}{s.nip ? ' · NIP ' + s.nip : ''}</b></div>
              ))}
              {missing.map(r => (
                <p className="hint" key={r} style={{ color: '#A33A2B' }}>Peran {r} tidak terisi — tidak ada pejabat terverifikasi/menunggu SK.</p>
              ))}
              <button className="btn primary full" onClick={confirmApprove}><ShieldCheck size={15} /> Sahkan sekarang</button>
              <button className="btn ghost full" onClick={() => setApprovePreview(null)}>Batal</button>
            </div>
          </div>
        )
      })()}

      {/* ---- modal kelompok ---- */}
      {groupForm && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setGroupForm(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Tambah kelompok">
            <div className="modal-head">
              <h2>Tambah kelompok</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setGroupForm(null)}>×</button>
            </div>
            <Field label="Label kelompok (mis. '1.5 Sarana Prasarana')" value={groupForm.label}
              onChange={v => setGroupForm(f => f && ({ ...f, label: v }))} />
            <button className="btn primary full" onClick={saveGroup}>Simpan kelompok</button>
            <button className="btn ghost full" onClick={() => setGroupForm(null)}>Batal</button>
          </div>
        </div>
      )}
    </section>
  )
}

function GroupRows({
  node, realizationOf, isDraft, onEditItem, onDeleteItem, onToggleReported,
}: {
  node: ReturnType<typeof buildTree>[number]
  realizationOf: (id: string) => number
  isDraft: boolean
  onEditItem: (item: BudgetPlanItem) => void
  onDeleteItem: (item: BudgetPlanItem) => void
  onToggleReported: (item: BudgetPlanItem, reported: boolean) => void
}) {
  const groupSum = node.items.reduce((s, i) => s + i.amount, 0)
  return (
    <>
      <tr style={{ background: 'var(--bg-soft, #f6f2ee)' }}>
        <td colSpan={4}><b>{node.group ? node.group.groupLabel : '(tanpa kelompok)'}</b></td>
        <td className="money rule-left"><b>{idr(groupSum)}</b></td>
        <td colSpan={isDraft ? 4 : 3}></td>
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
            <td>
              <span className={i.reported ? 'pill green' : 'pill orange'}>{i.reported ? 'Sudah' : 'Belum'}</span>
              {isDraft && (
                <button className="icon-btn" title={i.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                  onClick={() => onToggleReported(i, !i.reported)}
                  style={{ color: i.reported ? '#3E6B57' : '#8A5A16' }}>
                  {i.reported ? <Check size={14} /> : <Clipboard size={14} />}
                </button>
              )}
            </td>
            {isDraft && (
              <td style={{ textAlign: 'center' }}>
                <button className="icon-btn" title="Edit" onClick={() => onEditItem(i)}><Pencil size={14} /></button>
                <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }} onClick={() => onDeleteItem(i)}><Trash2 size={14} /></button>
              </td>
            )}
          </tr>
        )
      })}
    </>
  )
}