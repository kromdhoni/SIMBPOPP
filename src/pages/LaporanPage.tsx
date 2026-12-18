import { Download, FileText, Clipboard, Check } from 'lucide-react'
import type { BudgetItem, Transaction } from '../types'
import { idr } from '../lib/format'
import { exportCsv, exportPdf, exportXlsx, type PdfMeta } from '../lib/exports'
import { PeriodFilter, Empty, RampMeter, type SortResult } from '../components/ui'

export type LaporanPageProps = {
  budgets: BudgetItem[]
  unrealisasi: Transaction[]
  unrepSort: SortResult<Transaction>
  planned: number; received: number; spent: number; current: number
  year: number
  reportTitle: string
  pdfMeta: PdfMeta
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  realizationOf: (budgetId: string) => number
  onToggleBudgetReported: (id: string, reported: boolean) => void
  onToggleTxReported: (id: string, reported: boolean) => void
}

export function LaporanPage({
  budgets, unrealisasi, unrepSort, planned, received, spent, current, year, reportTitle, pdfMeta,
  dateFrom, dateTo, onDateFrom, onDateTo, canEdit, realizationOf,
  onToggleBudgetReported, onToggleTxReported,
}: LaporanPageProps) {
  const realisasiRows = budgets.map(b => {
    const total = b.volume * b.unitPrice
    const used = realizationOf(b.id)
    const pct = total ? Math.round((used / total) * 100) : 0
    return [b.code, b.component, b.description, idr(total), idr(used), idr(total - used), pct + '%', b.reported ? 'Sudah' : 'Belum']
  })
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Laporan Internal</h3><p>Rekap ini bukan pengganti format pelaporan resmi BPOPP.</p></div>
        <div className="actions">
          <button className="btn ghost" onClick={() => exportCsv(
            realisasiRows.map(r => ({
              kode: r[0], komponen: r[1], uraian: r[2], pagu: r[3],
              realisasi: r[4], sisa: r[5], persen: r[6], dilapor: r[7],
            })), 'realisasi-rkas-' + year)}><Download size={16} /> CSV</button>
          <button className="btn ghost" onClick={() => exportPdf(
            (reportTitle || 'Laporan Realisasi RKAS') + ' ' + year,
            ['Kode', 'Komponen', 'Uraian', 'Pagu', 'Realisasi', 'Sisa', '%', 'Lapor'],
            realisasiRows, 'realisasi-rkas-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
          <button className="btn ghost" onClick={() => exportXlsx(
            'Realisasi RKAS ' + year,
            ['Kode', 'Komponen', 'Uraian', 'Pagu', 'Realisasi', 'Sisa', 'Persen', 'Lapor'],
            realisasiRows, 'realisasi-rkas-' + year)}><Clipboard size={16} /> XLSX</button>
        </div>
      </div>
      <PeriodFilter from={dateFrom} to={dateTo} onFrom={onDateFrom} onTo={onDateTo} />
      <div className="report-grid">
        <div><small>Anggaran RKAS</small><b>{idr(planned)}</b></div>
        <div><small>Penerimaan</small><b>{idr(received)}</b></div>
        <div><small>Pengeluaran</small><b>{idr(spent)}</b></div>
        <div><small>Saldo</small><b>{idr(current)}</b></div>
      </div>

      <h4>Realisasi per komponen</h4>
      {budgets.map(b => {
        const total = b.volume * b.unitPrice
        const used = realizationOf(b.id)
        const pct = total ? (used / total) * 100 : 0
        return (
          <div className="budget-line" key={b.id}>
            <div className="budget-head">
              <div>
                <b>{b.description}</b>
                <span className="budget-sub">{b.code} · {b.component}</span>
              </div>
              <span className={b.reported ? 'pill green' : 'pill orange'}>
                {b.reported ? 'Sudah dilaporkan' : 'Belum dilaporkan'}
              </span>
            </div>
            <div className="budget-nums">
              <span>Pagu <b>{idr(total)}</b></span>
              <span>Realisasi <b>{idr(used)}</b></span>
              <span>Sisa <b>{idr(total - used)}</b></span>
              <span>% <b>{Math.round(pct)}%</b></span>
              {canEdit && (
                <button className="icon-btn" title={b.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                  onClick={() => onToggleBudgetReported(b.id, !b.reported)}
                  style={{ color: b.reported ? '#3E6B57' : '#8A5A16' }}>
                  {b.reported ? <Check size={13} /> : <Clipboard size={13} />}
                </button>
              )}
            </div>
            <RampMeter pct={pct} label={pct > 100 ? 'Di atas rencana' : 'Realisasi'} />
          </div>
        )
      })}
      {!budgets.length && <Empty text="Belum ada item RKAS untuk tahun ini." />}

      <h4>Transaksi belum dilaporkan <span className="count-badge">{unrealisasi.length}</span></h4>
      {unrealisasi.length ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>{unrepSort.th('date', 'Tanggal')}{unrepSort.th('description', 'Uraian')}{unrepSort.th('category', 'Kategori')}
                {unrepSort.th('amount', 'Nominal', 'money rule-left')}<th>Lapor</th></tr>
            </thead>
            <tbody>
              {unrepSort.sorted.map(t => (
                <tr key={t.id}>
                  <td>{t.date}</td><td><b>{t.description}</b></td><td>{t.category}</td>
                  <td className="money rule-left">{idr(t.amount)}</td>
                  <td>
                    {canEdit ? (
                      <button className="btn tiny-btn" onClick={() => onToggleTxReported(t.id, true)}>
                        <Clipboard size={12} /> Tandai terlapor
                      </button>
                    ) : <span className="pill orange">Belum</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty text="Semua transaksi sudah ditandai dilaporkan." />
      )}
    </section>
  )
}