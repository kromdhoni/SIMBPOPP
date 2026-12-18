import { lazy, Suspense } from 'react'
import { BookOpen, ArrowDownToLine, ArrowUpFromLine, Wallet, AlertTriangle } from 'lucide-react'
import type { Transaction, DocumentItem, Page } from '../types'
import { idr } from '../lib/format'
import { RampMeter } from '../components/ui'
import { TxTable } from '../components/TxTable'

// Grafik dimuat terpisah agar halaman lain tidak ikut menanggung bobot recharts.
const CashFlowChart = lazy(() => import('../components/CashFlowChart'))

export type DashboardPageProps = {
  year: number
  planned: number; received: number; spent: number; current: number
  t0: string
  todayTxCount: number
  inToday: number; outToday: number
  chart: { month: string; masuk: number; keluar: number }[]
  budgetsThisYearCount: number
  postedCount: number
  unrealisasiCount: number
  documentsCount: number
  inventoryCount: number
  recentTx: Transaction[]
  documents: DocumentItem[]
  canEdit: boolean
  onEditTx: (id: string) => void
  onDeleteTx: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  onNavigate: (page: Page) => void
}

const statCard = (label: string, value: string, Icon: any, sub: string, spine?: boolean) => (
  <div className={spine ? 'stat spine' : 'stat'}>
    <div className="stat-top"><span>{label}</span><i><Icon size={15} /></i></div>
    <strong>{value}</strong>
    <small>{sub}</small>
  </div>
)

export function DashboardPage({
  year, planned, received, spent, current, t0, todayTxCount, inToday, outToday, chart,
  budgetsThisYearCount, postedCount, unrealisasiCount, documentsCount, inventoryCount,
  recentTx, documents, canEdit, onEditTx, onDeleteTx, onToggleReported, onNavigate,
}: DashboardPageProps) {
  return (
    <>
      <div className="stats">
        {statCard('Anggaran RKAS', idr(planned), BookOpen, 'Rencana tahun ' + year)}
        {statCard('Dana Diterima', idr(received), ArrowDownToLine, 'Transaksi penerimaan posted')}
        {statCard('Pengeluaran', idr(spent), ArrowUpFromLine, 'Transaksi pengeluaran posted')}
        {statCard('Saldo Berjalan', idr(current), Wallet, 'Saldo awal + arus kas', true)}
      </div>

      <div className="daily-strip" role="group" aria-label={'Ringkasan kas hari ini, ' + t0}>
        <div className="daily-card in">
          <i><ArrowDownToLine size={15} /></i>
          <div><small>Pemasukan · {t0}</small><b>{idr(inToday)}</b></div>
        </div>
        <div className="daily-card out">
          <i><ArrowUpFromLine size={15} /></i>
          <div><small>Pengeluaran · {t0}</small><b>{idr(outToday)}</b></div>
        </div>
        <div className="daily-card net">
          <i><Wallet size={15} /></i>
          <div><small>Bersih · {todayTxCount} transaksi</small><b>{idr(inToday - outToday)}</b></div>
        </div>
      </div>

      <div className="grid-two">
        <section className="panel animate-in">
          <span className="caption">Bagian 02 — Arus kas</span>
          <div className="panel-head">
            <div><h3>Arus Kas Bulanan</h3><p>Penerimaan dan pengeluaran tahun {year}</p></div>
          </div>
          <Suspense fallback={<div className="chart chart-loading"><span>Memuat grafik…</span></div>}>
            <CashFlowChart data={chart} />
          </Suspense>
          <div className="chart-legend">
            <span><i style={{ background: '#3E6B57' }} />Penerimaan</span>
            <span><i style={{ background: '#8A5A16' }} />Pengeluaran</span>
          </div>
        </section>

        <section className="panel animate-in">
          <span className="caption">Bagian 03 — Realisasi</span>
          <h3>Ringkasan Realisasi</h3>
          <p>Penggunaan terhadap rencana RKAS</p>
          <RampMeter pct={planned ? spent / planned * 100 : 0} />
          <div style={{ marginTop: 14 }}>
            <div className="mini-row"><span>Total item RKAS</span><b>{budgetsThisYearCount}</b></div>
            <div className="mini-row"><span>Transaksi posted</span><b>{postedCount}</b></div>
            <div className="mini-row"><span>Belum dilaporkan</span><b>{unrealisasiCount}</b></div>
            <div className="mini-row"><span>Dokumen tersimpan</span><b>{documentsCount}</b></div>
            <div className="mini-row"><span>Barang inventaris</span><b>{inventoryCount}</b></div>
          </div>
        </section>
      </div>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Transaksi Terbaru</h3><p>Aktivitas keuangan tahun berjalan</p></div>
          <button className="btn ghost" onClick={() => onNavigate('Transaksi')}>Lihat semua</button>
        </div>
        <TxTable rows={recentTx} onEdit={onEditTx}
          onDelete={onDeleteTx} onToggleReported={onToggleReported}
          canEdit={canEdit} documents={documents} />
      </section>

      <div className="notice">
        <AlertTriangle size={18} />
        <span><b>Pengingat kepatuhan:</b> sesuaikan komponen RKAS, format BKU, dan laporan dengan petunjuk teknis serta aplikasi resmi BPOPP Jawa Timur.</span>
      </div>
    </>
  )
}