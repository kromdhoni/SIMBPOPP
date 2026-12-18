import { Plus, FileText, Clipboard, Pencil, Trash2, Check } from 'lucide-react'
import type { Disbursement } from '../types'
import { idr } from '../lib/format'
import { exportPdf, exportXlsx, type PdfMeta } from '../lib/exports'
import { DISB_STATUSES } from '../lib/constants'
import { SearchBox, PeriodFilter, Empty, type SortResult } from '../components/ui'

export type PencairanPageProps = {
  rows: Disbursement[]
  sort: SortResult<Disbursement>
  year: number; pdfMeta: PdfMeta
  query: string; onQuery: (v: string) => void
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  changedStages: Record<string, boolean>
  onAcknowledge: (d: Disbursement) => void
  onStatusChange: (id: string, status: string) => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onAdd: () => void
}

export function PencairanPage({
  rows, sort, year, pdfMeta, query, onQuery, dateFrom, dateTo, onDateFrom, onDateTo,
  canEdit, changedStages, onAcknowledge, onStatusChange, onEdit, onDelete, onAdd,
}: PencairanPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Monitoring Pencairan Dana</h3><p>Catat tahapan dan bukti penerimaan bantuan.</p></div>
        <div className="actions">
          {canEdit && (
            <button className="btn primary" onClick={onAdd}>
              <Plus size={16} /> Tambah pencairan
            </button>
          )}
          <button className="btn ghost" onClick={() => exportPdf(
            'Laporan Pencairan ' + year,
            ['Tahap', 'Komponen RKAS', 'Tgl Pengajuan', 'Tgl Cair', 'Nominal', 'Status'],
            rows.map(d => [d.stage, d.component || '—', d.appliedDate, d.paidDate || '—', idr(d.amount), d.status]),
            'pencairan-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
          <button className="btn ghost" onClick={() => exportXlsx(
            'Pencairan ' + year,
            ['Tahap', 'Komponen RKAS', 'Tgl Pengajuan', 'Tgl Cair', 'Nominal', 'Status'],
            rows.map(d => [d.stage, d.component || '—', d.appliedDate, d.paidDate || '—', d.amount, d.status]),
            'pencairan-' + year)}><Clipboard size={16} /> XLSX</button>
        </div>
      </div>
      <PeriodFilter from={dateFrom} to={dateTo} onFrom={onDateFrom} onTo={onDateTo} />
      <SearchBox value={query} onChange={onQuery} placeholder="Cari tahap, komponen, atau catatan pencairan..." />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{sort.th('stage', 'Tahap')}{sort.th('component', 'Komponen RKAS')}{sort.th('appliedDate', 'Tgl pengajuan')}{sort.th('paidDate', 'Tgl cair')}
              {sort.th('amount', 'Nominal', 'money rule-left')}{sort.th('status', 'Status')}
              <th style={{ width: 140, textAlign: 'center' }}>Aksi</th></tr>
          </thead>
          <tbody>
            {sort.sorted.map(d => (
              <tr key={d.id} className={changedStages[d.id] ? 'stage-berubah' : ''}>
                <td><b>{d.stage}</b></td>
                <td>{d.component || '—'}</td>
                <td>{d.appliedDate}</td>
                <td>{d.paidDate || '—'}</td>
                <td className="money rule-left">{idr(d.amount)}</td>
                <td>
                  {changedStages[d.id]
                    ? <span className="stage-flash"><i />Berubah</span>
                    : canEdit ? (
                      <select className="status-select" value={d.status} aria-label={'Ubah status ' + d.stage}
                        onChange={e => onStatusChange(d.id, e.target.value)}>
                        {DISB_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    ) : <span className="pill">{d.status}</span>}
                </td>
                <td style={{ textAlign: 'center' }}>
                  <button className="icon-btn" title="Edit" onClick={() => onEdit(d.id)}><Pencil size={14} /></button>
                  {canEdit && (
                    <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                      onClick={() => onDelete(d.id)}><Trash2 size={14} /></button>
                  )}
                  {changedStages[d.id] && (
                    <button className="icon-btn" title="Tandai sudah dibaca" onClick={() => onAcknowledge(d)}><Check size={14} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sort.sorted.length && <Empty text={query ? 'Tidak ada pencairan yang cocok dengan pencarian.' : 'Belum ada data pencairan.'} />}
      </div>
    </section>
  )
}