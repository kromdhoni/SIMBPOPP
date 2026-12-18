import { Download, FileText, Clipboard } from 'lucide-react'
import { idr } from '../lib/format'
import { exportCsv, exportPdf, exportXlsx, type PdfMeta, type BkuRow } from '../lib/exports'
import { PeriodFilter, Empty, type SortResult } from '../components/ui'

export type BkuPageProps = {
  sort: SortResult<BkuRow>
  year: number
  pdfMeta: PdfMeta
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  postedCount: number
  current: number
}

export function BkuPage({
  sort, year, pdfMeta, dateFrom, dateTo, onDateFrom, onDateTo, postedCount, current,
}: BkuPageProps) {
  const rows = sort.sorted
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Buku Kas Umum (rekap internal)</h3><p>Dihitung langsung dari transaksi posted agar tidak ada duplikasi pencatatan.</p></div>
        <div className="actions">
          <button className="btn ghost" onClick={() => exportCsv(
            rows.map(r => ({ tanggal: r[0], uraian: r[1], penerimaan: r[2], pengeluaran: r[3], saldo: r[4] })),
            'bku-' + year)}><Download size={16} /> CSV</button>
          <button className="btn ghost" onClick={() => exportPdf(
            'Buku Kas Umum ' + year,
            ['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Saldo'],
            rows.map(r => [r[0], r[1], idr(r[2]), idr(r[3]), idr(r[4])]),
            'bku-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
          <button className="btn ghost" onClick={() => exportXlsx(
            'BKU ' + year,
            ['Tanggal', 'Uraian', 'Penerimaan', 'Pengeluaran', 'Saldo'],
            rows, 'bku-' + year)}><Clipboard size={16} /> XLSX</button>
        </div>
      </div>
      <PeriodFilter from={dateFrom} to={dateTo} onFrom={onDateFrom} onTo={onDateTo} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{sort.th('0', 'Tanggal')}{sort.th('1', 'Uraian')}{sort.th('2', 'Penerimaan', 'money rule-left')}
              {sort.th('3', 'Pengeluaran', 'money')}{sort.th('4', 'Saldo', 'money')}</tr>
          </thead>
          <tbody>
            {rows.filter(r => r[1] !== 'Saldo awal').map((r, i) => (
              <tr key={i}>
                <td>{r[0]}</td><td>{r[1]}</td>
                <td className="money rule-left">{r[2] ? idr(r[2]) : '—'}</td>
                <td className="money">{r[3] ? idr(r[3]) : '—'}</td>
                <td className="money"><b>{idr(r[4])}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!postedCount && <Empty text="Belum ada transaksi posted." />}
      </div>
      <div className="balance-box"><span>Saldo akhir</span><b>{idr(current)}</b></div>
    </section>
  )
}