import { useMemo, useState } from 'react'
import { Plus, FileSignature, PenLine, CheckCircle2, Trash2, Download } from 'lucide-react'
import type { Receipt, Transaction, BudgetItem } from '../types'
import { idr, today } from '../lib/format'
import { draftReceipt, componentForTransaction } from '../lib/receipts'
import type { Audience } from '../lib/docs/types'
import { SearchBox, Field } from '../components/ui'

/* Label & pill status kuitansi. */
const STATUS_LABEL = { draft: 'Draft', signed: 'Ditandatangani', settled: 'Lunas' } as const
const STATUS_PILL = { draft: 'pill', signed: 'pill green', settled: 'pill' } as const

export type KuitansiPageProps = {
  receipts: Receipt[]
  counters: { year: number; lastSeq: number }[]
  tx: Transaction[]            // transaksi tahun berjalan
  budgets: BudgetItem[]
  year: number
  canEdit: boolean
  schoolCode: string           // segmen nomor kuitansi (receiptSchoolCode)
  onCreate: (receipt: Receipt, linkedTxIds: string[]) => void
  onSign: (id: string) => void
  onSettle: (id: string, settleDate: string) => void
  onDelete: (id: string, linkedTxIds: string[]) => void
  onGenerateKuitansi: (receipt: Receipt, format: 'pdf' | 'docx', audience: Audience) => void
}

type Wizard = {
  selected: string[]           // id transaksi terpilih
  date: string
  component: 'BBJ' | 'BM'
  componentTouched: boolean    // user pernah mengganti derivasi otomatis?
  payerName: string
  payerTouched: boolean
}

export function KuitansiPage({ receipts, counters, tx, budgets, year, canEdit, schoolCode, onCreate, onSign, onSettle, onDelete, onGenerateKuitansi }: KuitansiPageProps) {
  const [query, setQuery] = useState('')
  const [wizard, setWizard] = useState<Wizard | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [settleDate, setSettleDate] = useState<string>(today())
  const [audience, setAudience] = useState<Audience>('internal')

  /* Transaksi posted tahun berjalan yang belum tertaut kuitansi. */
  const available = useMemo(
    () => tx.filter(t => t.status === 'posted' && !t.receiptId).sort((a, b) => b.date.localeCompare(a.date)),
    [tx],
  )
  const receiptFor = (id: string | null) => receipts.find(r => r.id === id) || null
  const detail = receiptFor(detailId)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return receipts
    return receipts.filter(r => r.number.toLowerCase().includes(q) || r.payerName.toLowerCase().includes(q))
  }, [receipts, query])

  /* ---- wizard draft ---- */
  const selectedTxs = useMemo(
    () => (wizard ? tx.filter(t => wizard.selected.includes(t.id)) : []),
    [wizard, tx],
  )
  const wizardAmount = selectedTxs.reduce((s, t) => s + t.amount, 0)
  const wizardVendors = useMemo(() => {
    const v: string[] = []
    for (const t of selectedTxs) { const s = (t.vendor || '').trim(); if (s && !v.includes(s)) v.push(s) }
    return v.join(' & ')
  }, [selectedTxs])
  const effectivePayer = wizard ? (wizard.payerTouched ? wizard.payerName : wizardVendors) : ''

  const openWizard = () => setWizard({ selected: [], date: today(), component: 'BBJ', componentTouched: false, payerName: '', payerTouched: false })

  /* Komponen: selama user belum menyentuh radio, ikut derivasi tx terpilih pertama. */
  const syncComponent = (w: Wizard, selected: string[]): Wizard => {
    if (w.componentTouched) return w
    const first = tx.filter(t => selected.includes(t.id))[0]
    return first ? { ...w, component: componentForTransaction(first, budgets) } : w
  }

  const saveWizard = () => {
    if (!wizard) return
    if (!wizard.selected.length) return alert('Pilih minimal satu transaksi.')
    const chosen = tx.filter(t => wizard.selected.includes(t.id))
    const receipt = draftReceipt({
      txs: chosen, budgets, receipts, counters,
      schoolCode, date: wizard.date,
      component: wizard.component || undefined,
      payerName: effectivePayer || undefined,
    })
    onCreate(receipt, chosen.map(t => t.id))
    setWizard(null)
  }

  /* ---- detail: tanda tangan / lunas / hapus ---- */
  const doSign = (r: Receipt) => onSign(r.id)
  const doSettle = (r: Receipt) => {
    if (settleDate < r.date) return alert('Tanggal lunas tidak boleh sebelum tanggal kuitansi.')
    onSettle(r.id, settleDate)
  }
  const doDelete = (r: Receipt) => {
    const linked = r.lines.map(l => l.transactionId).filter(Boolean) as string[]
    if (!confirm('Hapus kuitansi ' + r.number + '? Nomor TIDAK dipakai ulang. Tindakan ini tercatat di Audit Trail.')) return
    onDelete(r.id, linked)
  }

  return (
    <>
      <section className="panel animate-in">
        <div className="panel-head">
          <div>
            <h3>Kuitansi BPOPP</h3>
            <p>Nomor kanonik {'{SEQ}'}/SMK-YPM14/BPOPP/{'{BBJ|BM}'}/{'{bulan romawi}'}/{year} — SEQ global per tahun, tidak dipakai ulang. Satu kuitansi boleh mencakup beberapa transaksi.</p>
          </div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={openWizard}><Plus size={16} /> Buat kuitansi</button>
            </div>
          )}
        </div>
        <SearchBox value={query} onChange={setQuery} placeholder="Cari nomor atau penerima..." />
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nomor</th><th>Tanggal</th><th>Komponen</th><th>Terima dari</th><th>Jumlah</th><th>Status</th><th>Baris</th><th style={{ width: 120, textAlign: 'center' }}>Aksi</th></tr>
            </thead>
            <tbody>
              {filtered.map(r => (
                <tr key={r.id}>
                  <td><b>{r.number}</b></td>
                  <td>{r.date}</td>
                  <td><span className={r.component === 'BM' ? 'pill' : 'pill orange'}>{r.component}</span></td>
                  <td>{r.payerName || '—'}</td>
                  <td className="money rule-left">{idr(r.amount)}</td>
                  <td><span className={STATUS_PILL[r.status]}>{STATUS_LABEL[r.status]}</span></td>
                  <td>{r.lines.length}</td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="icon-btn" title="Detail" onClick={() => { setDetailId(r.id); setSettleDate(today()) }}><FileSignature size={14} /></button>
                    {canEdit && (
                      <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }} onClick={() => doDelete(r)}><Trash2 size={14} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <p className="hint">{receipts.length ? 'Tidak ada yang cocok.' : 'Belum ada kuitansi. Buat dari transaksi posted.'}</p>}
        </div>
      </section>

      {/* ---- wizard draft ---- */}
      {wizard && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setWizard(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Buat kuitansi" style={{ maxWidth: 720 }}>
            <div className="modal-head">
              <h2>Buat kuitansi</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setWizard(null)}>×</button>
            </div>
            <p className="hint">Pilih 1..n transaksi posted yang belum tertaut kuitansi. Nomor, terbilang, dan komponen terisi otomatis saat disimpan.</p>
            <div className="table-wrap" style={{ maxHeight: 260, overflow: 'auto' }}>
              <table>
                <thead><tr><th style={{ width: 36 }}></th><th>Tanggal</th><th>Uraian</th><th>Vendor</th><th className="money rule-left">Nominal</th></tr></thead>
                <tbody>
                  {available.map(t => (
                    <tr key={t.id}>
                      <td><input type="checkbox" checked={wizard.selected.includes(t.id)}
                        onChange={e => setWizard(w => {
                          if (!w) return w
                          const selected = e.target.checked ? [...w.selected, t.id] : w.selected.filter(x => x !== t.id)
                          return syncComponent({ ...w, selected }, selected)
                        })} /></td>
                      <td>{t.date}</td>
                      <td>{t.description}</td>
                      <td>{t.vendor || '—'}</td>
                      <td className="money rule-left">{idr(t.amount)}</td>
                    </tr>
                  ))}
                  {!available.length && <tr><td colSpan={5} className="hint">Tidak ada transaksi posted yang belum tertaut.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="grid-two" style={{ marginTop: 12 }}>
              <Field label="Tanggal kuitansi" type="date" value={wizard.date}
                onChange={v => setWizard(w => w && ({ ...w, date: v }))} />
              <div>
                <label>Komponen pembiayaan</label>
                <select value={wizard.component} onChange={e => setWizard(w => w && ({ ...w, component: e.target.value as 'BBJ' | 'BM', componentTouched: true }))}>
                  <option value="BBJ">BBJ — Belanja Barang/Jasa</option>
                  <option value="BM">BM — Belanja Modal</option>
                </select>
                {selectedTxs[0] && (
                  <small className="hint">Derivasi otomatis: {componentForTransaction(selectedTxs[0], budgets)} (bisa diganti).</small>
                )}
              </div>
            </div>
            <Field label="Terima dari" value={effectivePayer}
              onChange={v => setWizard(w => w && ({ ...w, payerName: v, payerTouched: true }))} />
            <div className="balance-box" style={{ marginTop: 12 }}>
              <span>Jumlah ({selectedTxs.length} transaksi)</span>
              <b>{idr(wizardAmount)}</b>
            </div>
            <button className="btn primary full" onClick={saveWizard} disabled={!selectedTxs.length}>Simpan draft</button>
            <button className="btn ghost full" onClick={() => setWizard(null)}>Batal</button>
          </div>
        </div>
      )}

      {/* ---- detail ---- */}
      {detail && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setDetailId(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={'Kuitansi ' + detail.number}>
            <div className="modal-head">
              <h2>{detail.number}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setDetailId(null)}>×</button>
            </div>
            <div className="mini-row"><span>Status</span><b><span className={STATUS_PILL[detail.status]}>{STATUS_LABEL[detail.status]}</span></b></div>
            <div className="mini-row"><span>Tanggal</span><b>{detail.date}</b></div>
            <div className="mini-row"><span>Terima dari</span><b>{detail.payerName || '—'}</b></div>
            <div className="mini-row"><span>Komponen</span><b>{detail.component}</b></div>
            {detail.settleDate && <div className="mini-row"><span>Tanggal lunas</span><b>{detail.settleDate}</b></div>}
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table>
                <thead><tr><th>Uraian</th><th>Qty</th><th className="money rule-left">Subtotal</th></tr></thead>
                <tbody>
                  {detail.lines.map(l => (
                    <tr key={l.id}><td>{l.description}</td><td>{l.qty} {l.unit}</td><td className="money rule-left">{idr(l.subtotal)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="balance-box">
              <span>Jumlah</span><b>{idr(detail.amount)}</b>
            </div>
            <p className="hint" style={{ marginTop: 6 }}><b>Terbilang:</b> {detail.amountInWords}</p>
            {detail.approverSnapshot?.length ? (
              <p className="hint"><b>Penand tangan:</b> {detail.approverSnapshot.map(p => p.name + ' (' + p.role + ')').join(', ')}</p>
            ) : null}
            {canEdit && detail.status === 'draft' && (
              <button className="btn primary full" onClick={() => doSign(detail)}><PenLine size={15} /> Tandai ditandatangani</button>
            )}
            {canEdit && detail.status === 'signed' && (
              <>
                <Field label="Tanggal lunas" type="date" value={settleDate} onChange={setSettleDate} />
                <button className="btn primary full" onClick={() => doSettle(detail)}><CheckCircle2 size={15} /> Tandai lunas</button>
              </>
            )}
            {/* Dokumen (Fase 4b): PDF = arsip final; DOCX = draft editable. */}
            <h4 style={{ margin: '12px 0 6px' }}>Unduh dokumen</h4>
            <div className="grid-two">
              <select value={audience} onChange={e => setAudience(e.target.value as Audience)} aria-label="Audience dokumen">
                <option value="internal">Internal</option>
                <option value="dinas">Dinas</option>
              </select>
              <div className="actions">
                <button className="btn ghost" onClick={() => onGenerateKuitansi(detail, 'pdf', audience)}><Download size={15} /> PDF</button>
                <button className="btn ghost" onClick={() => onGenerateKuitansi(detail, 'docx', audience)}><Download size={15} /> DOCX</button>
              </div>
            </div>
            <button className="btn ghost full" onClick={() => setDetailId(null)}>Tutup</button>
          </div>
        </div>
      )}
    </>
  )
}