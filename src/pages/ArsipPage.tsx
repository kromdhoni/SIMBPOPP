import { FileBarChart, Link2, Link2Off, Download, Trash2, Plus } from 'lucide-react'
import type { Transaction, DocumentItem } from '../types'
import { Empty } from '../components/ui'

export type ArsipPageProps = {
  documents: DocumentItem[]
  txThisYear: Transaction[]
  allTransactions: Transaction[]
  canEdit: boolean
  onUnlink: (txId: string, docId: string) => void
  onLink: (docId: string, txId: string) => void
  onDelete: (id: string) => void
  onAdd: () => void
}

export function ArsipPage({
  documents, txThisYear, allTransactions, canEdit, onUnlink, onLink, onDelete, onAdd,
}: ArsipPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Arsip Digital</h3><p>Demo menyimpan file kecil di browser ini. Produksi menggunakan Firebase Storage.</p></div>
        <div className="actions">
          {canEdit && (
            <button className="btn primary" onClick={onAdd}>
              <Plus size={16} /> Unggah dokumen
            </button>
          )}
        </div>
      </div>
      <div className="doc-grid">
        {documents.map(d => {
          const linked = allTransactions.filter(t => (t.documentIds || []).includes(d.id))
          return (
            <div className="doc-card" key={d.id}>
              <div className="doc-thumb"><FileBarChart size={20} /></div>
              <div className="doc-main">
                <b>{d.name}</b>
                <small>{d.category} · {d.date}</small>
                <small>{d.fileName}</small>
                {linked.map(t => (
                  <span className="doc-link-row" key={t.id}>
                    <Link2 size={11} /> {t.description}
                    {canEdit && (
                      <button className="icon-btn tiny" title="Lepas lampiran"
                        onClick={() => onUnlink(t.id, d.id)}><Link2Off size={11} /></button>
                    )}
                  </span>
                ))}
                {canEdit && (
                  <select className="link-select" value="" aria-label={`Hubungkan ${d.name} ke transaksi`}
                    onChange={e => { if (e.target.value) { onLink(d.id, e.target.value); e.target.value = '' } }}>
                    <option value="">+ Hubungkan ke transaksi…</option>
                    {txThisYear.map(t => <option key={t.id} value={t.id}>{t.description}</option>)}
                  </select>
                )}
              </div>
              {d.dataUrl && (
                <a href={d.dataUrl} download={d.fileName} className="icon-btn" aria-label={`Unduh ${d.name}`}>
                  <Download size={17} />
                </a>
              )}
              {canEdit && (
                <button className="icon-btn" title="Hapus dokumen" style={{ color: '#A33A2B' }}
                  aria-label={`Hapus ${d.name}`} onClick={() => onDelete(d.id)}><Trash2 size={15} /></button>
              )}
            </div>
          )
        })}
      </div>
      {!documents.length && <Empty text="Belum ada dokumen diarsipkan." />}
    </section>
  )
}