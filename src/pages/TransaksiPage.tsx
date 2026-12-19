import { Plus, Download, FileText, Clipboard, ArrowLeftRight } from 'lucide-react'
import type { Transaction, DocumentItem } from '../types'
import { idr } from '../lib/format'
import { exportCsv, exportPdf, exportXlsx, type PdfMeta } from '../lib/exports'
import { SearchBox, PeriodFilter } from '../components/ui'
import { TxTable } from '../components/TxTable'

export type TransaksiPageProps = {
  rows: Transaction[]
  year: number
  pdfMeta: PdfMeta
  query: string; onQuery: (v: string) => void
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  documents: DocumentItem[]
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  onAdd: () => void
  onTransfer: () => void
  receiptNumberFor: (t: Transaction) => string
}

export function TransaksiPage({
  rows, year, pdfMeta, query, onQuery, dateFrom, dateTo, onDateFrom, onDateTo,
  canEdit, documents, onEdit, onDelete, onToggleReported, onAdd, onTransfer, receiptNumberFor,
}: TransaksiPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Daftar Transaksi</h3><p>Transaksi posted masuk BKU; transaksi void tetap tersimpan untuk audit.</p></div>
        <div className="actions">
          {canEdit && (
            <>
              <button className="btn ghost" onClick={onTransfer} title="Transfer internal bank ↔ kas (dua leg berpasangan)">
                <ArrowLeftRight size={16} /> Transfer Bank ↔ Kas
              </button>
              <button className="btn primary" onClick={onAdd}>
                <Plus size={16} /> Tambah transaksi
              </button>
            </>
          )}
          <button className="btn ghost" onClick={() => exportCsv(
            rows.map(t => ({
              tanggal: t.date, uraian: t.description, kategori: t.category, jenis: t.type,
              nominal: t.amount, metode: t.method, vendor: t.vendor || '', bukti: t.receiptNo || '',
              dilapor: t.reported ? 'ya' : 'tidak',
            })), 'transaksi-' + year)}><Download size={16} /> CSV</button>
          <button className="btn ghost" onClick={() => exportPdf(
            'Laporan Transaksi ' + year,
            ['Tanggal', 'Uraian', 'Kategori', 'Jenis', 'Nominal', 'Status', 'Dilaporkan'],
            rows.map(t => [t.date, t.description, t.category, t.type, idr(t.amount), t.status, t.reported ? 'Sudah' : 'Belum']),
            'transaksi-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
          <button className="btn ghost" onClick={() => exportXlsx(
            'Transaksi ' + year,
            ['Tanggal', 'Uraian', 'Kategori', 'Jenis', 'Nominal', 'Status', 'Dilaporkan'],
            rows.map(t => [t.date, t.description, t.category, t.type, t.amount, t.status, t.reported ? 'Sudah' : 'Belum']),
            'transaksi-' + year)}><Clipboard size={16} /> XLSX</button>
        </div>
      </div>
      <SearchBox value={query} onChange={onQuery} placeholder="Cari uraian, kategori, vendor..." />
      <PeriodFilter from={dateFrom} to={dateTo} onFrom={onDateFrom} onTo={onDateTo} />
      <TxTable rows={rows} onEdit={onEdit}
        onDelete={onDelete} onToggleReported={onToggleReported}
        canEdit={canEdit} documents={documents} receiptNumberFor={receiptNumberFor} />
    </section>
  )
}