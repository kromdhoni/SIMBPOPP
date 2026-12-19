import { useState } from 'react'
import { Download, FileText, Clipboard } from 'lucide-react'
import { idr } from '../lib/format'
import { exportCsv } from '../lib/exports'
import type { BkuView } from '../lib/ledger'
import type { Audience } from '../lib/docs/types'
import { PeriodFilter, Empty } from '../components/ui'

export type BkuPageProps = {
  view: BkuView
  year: number
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  postedCount: number
  onGenerateBku: (format: 'pdf' | 'xlsx', audience: Audience) => void
}

/* Baris datar untuk ekspor: bulan + tanggal + NO BUKTI + uraian + penerimaan/pengeluaran/saldo. */
const flatten = (view: BkuView): (string | number)[][] => {
  const rows: (string | number)[][] = []
  for (const m of view.months) {
    rows.push(['', 'SALDO SEBELUMNYA', '', '', '', m.saldoAwal])
    for (const r of m.rows) rows.push([r.date, r.noBukti, r.uraian, r.penerimaan, r.pengeluaran, r.saldo])
  }
  return rows
}

export function BkuPage({ view, year, dateFrom, dateTo, onDateFrom, onDateTo, postedCount, onGenerateBku }: BkuPageProps) {
  const [audience, setAudience] = useState<Audience>('internal')
  const flat = flatten(view)
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Buku Kas Umum (otomatis)</h3><p>View atas transaksi posted per bulan — tidak ada input terpisah. Kolom NO BUKTI menampilkan nomor kuitansi tertaut.</p></div>
        <div className="actions">
          <select value={audience} onChange={e => setAudience(e.target.value as Audience)} aria-label="Audience dokumen" title="Varian audience (§6)">
            <option value="internal">Internal</option>
            <option value="dinas">Dinas</option>
          </select>
          <button className="btn ghost" onClick={() => exportCsv(
            flat.map(r => ({ tanggal: r[0], no_bukti: r[1], uraian: r[2], penerimaan: r[3], pengeluaran: r[4], saldo: r[5] })),
            'bku-' + year)}><Download size={16} /> CSV</button>
          <button className="btn ghost" onClick={() => onGenerateBku('pdf', audience)} title="Unduh PDF dokumen resmi (kop + blok sah)"><FileText size={16} /> PDF</button>
          <button className="btn ghost" onClick={() => onGenerateBku('xlsx', audience)} title="Unduh XLSX dokumen resmi"><Clipboard size={16} /> XLSX</button>
        </div>
      </div>
      <PeriodFilter from={dateFrom} to={dateTo} onFrom={onDateFrom} onTo={onDateTo} />
      {view.months.map(m => (
        <div key={m.month} style={{ marginBottom: 18 }}>
          <h4 style={{ margin: '10px 0 6px' }}>{m.canonical.toUpperCase()} {year}</h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Tgl Transaksi</th><th>No Bukti</th><th>Uraian</th><th className="money rule-left">Penerimaan</th><th className="money">Pengeluaran</th><th className="money">Saldo</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={5}><b>SALDO SEBELUMNYA</b></td>
                  <td className="money"><b>{idr(m.saldoAwal)}</b></td>
                </tr>
                {m.rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.date}</td>
                    <td><small>{r.noBukti || '—'}</small></td>
                    <td>{r.uraian}</td>
                    <td className="money rule-left">{r.penerimaan ? idr(r.penerimaan) : '—'}</td>
                    <td className="money">{r.pengeluaran ? idr(r.pengeluaran) : '—'}</td>
                    <td className="money"><b>{idr(r.saldo)}</b></td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={3}><b>SALDO {m.canonical.toUpperCase()}</b></td>
                  <td className="money rule-left"><b>{idr(m.income)}</b></td>
                  <td className="money"><b>{idr(m.expense)}</b></td>
                  <td className="money"><b>{idr(m.saldoAkhir)}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {!postedCount && <Empty text="Belum ada transaksi posted." />}
      <div className="grid-three" style={{ marginTop: 8 }}>
        <div className="balance-box"><span>Saldo Bank</span><b>{idr(view.bankBalance)}</b></div>
        <div className="balance-box"><span>Saldo Kas</span><b>{idr(view.cashBalance)}</b></div>
        <div className="balance-box"><span>Saldo Total</span><b>{idr(view.totalBalance)}</b></div>
      </div>
    </section>
  )
}