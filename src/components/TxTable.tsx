import { useState } from 'react'
import { ChevronRight, Paperclip, Check, Clipboard, Trash2, Pencil, Undo2 } from 'lucide-react'
import type { Transaction, DocumentItem } from '../types'
import { idr } from '../lib/format'
import { useSortable, Empty } from './ui'

/* ==========================================================================
   MODE FOKUS (raise dari FEED-VERTICAL)
   Di HP, transaksi dapat difokuskan satu per satu dengan gulir snap penuh.
   ========================================================================== */

function FocusRail({
  rows, onDelete, onToggleReported, canEdit, documents,
}: {
  rows: Transaction[]
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  canEdit: boolean
  documents: DocumentItem[]
}) {
  if (!rows.length) return null
  return (
    <div className="focus-rail">
      {rows.map(t => {
        const docs = documents.filter(d => (t.documentIds || []).includes(d.id))
        return (
          <article className="focus-card" key={t.id}>
            <div className="focus-card-top">
              <time>{t.date}</time>
              <span className={t.type === 'income' ? 'pill green' : 'pill orange'}>
                {t.type === 'income' ? 'Penerimaan' : 'Pengeluaran'}
              </span>
            </div>
            <b>{t.description}</b>
            <div className="kategori">{t.category}{t.vendor ? ' · ' + t.vendor : ''}</div>
            <span className="nominal">{idr(t.amount)}</span>
            <div className="focus-meta">
              {docs.length > 0 && <span className="doc-badge"><Paperclip size={11} /> {docs.length}</span>}
              <span className={t.reported ? 'pill green' : 'pill orange'}>{t.reported ? 'Sudah dilaporkan' : 'Belum dilaporkan'}</span>
              {canEdit && t.status === 'posted' && (
                <button className="icon-btn tiny" title={t.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                  onClick={() => onToggleReported(t.id, !t.reported)}>
                  {t.reported ? <Check size={12} /> : <Clipboard size={12} />}
                </button>
              )}
            </div>
            {canEdit && t.status === 'posted' && (
              <button className="icon-btn batal" title="Hapus transaksi" aria-label={`Hapus ${t.description}`}
                onClick={() => onDelete(t.id)}><Trash2 size={15} /></button>
            )}
          </article>
        )
      })}
    </div>
  )
}

export function TxTable({
  rows, onEdit, onDelete, onToggleReported, canEdit, documents, receiptNumberFor,
}: {
  rows: Transaction[]
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  canEdit: boolean
  documents: DocumentItem[]
  receiptNumberFor?: (t: Transaction) => string
}) {
  const [focus, setFocus] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 760)
  const { sorted, th } = useSortable(rows, 'date')
  return (
    <>
      <div className="focus-hint" style={{ display: focus ? 'flex' : 'none' }}>
        <ChevronRight size={13} /> Geser ke samping untuk transaksi berikutnya
      </div>
      <div className={focus ? 'focus-mode' : ''}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {th('date', 'Tanggal')}{th('description', 'Uraian')}{th('category', 'Kategori')}{th('type', 'Jenis')}
                {th('amount', 'Nominal', 'money rule-left')}<th>Bukti</th>{th('status', 'Status')}<th>Lapor</th>
                <th style={{ width: 110, textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(t => {
                const docs = documents.filter(d => (t.documentIds || []).includes(d.id))
                return (
                  <tr key={t.id}>
                    <td>{t.date}</td>
                    <td><b>{t.description}</b><small className="sub-cell">{[t.vendor, receiptNumberFor?.(t)].filter(Boolean).join(' · ') || t.receiptNo || ''}</small></td>
                    <td>{t.category}</td>
                    <td>
                      <span className={t.type === 'income' ? 'pill green' : 'pill orange'}>{t.type === 'income' ? 'Penerimaan' : 'Pengeluaran'}</span>
                      {t.transferKind && t.transferKind !== 'normal' && (
                        <span className="pill" title="Transfer internal (dua leg berpasangan)" style={{ marginLeft: 4 }}>
                          {t.transferKind === 'bank_to_cash' ? 'B→K' : t.transferKind === 'cash_to_bank' ? 'K→B' : 'Dana masuk'}
                        </span>
                      )}
                    </td>
                    <td className="money rule-left">{idr(t.amount)}</td>
                    <td>
                      {docs.length > 0
                        ? <span className="doc-badge" title={docs.map(d => d.name).join(', ')}><Paperclip size={11} /> {docs.length}</span>
                        : <span className="muted-dash">—</span>}
                    </td>
                    <td><span className={'pill ' + (t.status === 'posted' ? 'green' : t.status === 'void' ? 'red' : '')}>{t.status}</span></td>
                    <td>
                      {canEdit ? (
                        <button className="icon-btn" title={t.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                          onClick={() => onToggleReported(t.id, !t.reported)}
                          style={{ color: t.reported ? '#3E6B57' : '#8A5A16' }}>
                          {t.reported ? <Check size={14} /> : <Clipboard size={14} />}
                        </button>
                      ) : <span className="muted-dash">—</span>}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {canEdit && t.status === 'posted' && (
                        <>
                          <button className="icon-btn" title="Edit" onClick={() => onEdit(t.id)}><Pencil size={14} /></button>
                          <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                            onClick={() => onDelete(t.id)}><Trash2 size={14} /></button>
                        </>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty text="Belum ada transaksi." />}
        </div>
        <FocusRail rows={sorted} onDelete={onDelete} onToggleReported={onToggleReported}
          canEdit={canEdit} documents={documents} />
      </div>
      <button className="btn ghost mode-focus-btn" onClick={() => setFocus(f => !f)}>
        <Undo2 size={14} /> {focus ? 'Tampilkan tabel' : 'Mode fokus'}
      </button>
    </>
  )
}