import { useMemo, useState } from 'react'
import { Plus, FileSignature, Trash2 } from 'lucide-react'
import type { CashClosing, CashInspection, Transaction, Account, Masters, PaperDenom } from '../types'
import { idr, today, uid, rupiahInput } from '../lib/format'
import { buildBku } from '../lib/ledger'
import { DENOMS, closingTotals, previousClosingDate } from '../lib/closing'
import { Field } from '../components/ui'

const MONTH_NAMES_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const STATUS_LABEL = { draft: 'Draft', signed: 'Ditandatangani' } as const

export type RpkBapkPageProps = {
  closings: CashClosing[]
  inspections: CashInspection[]
  tx: Transaction[]
  accounts: Account[]
  masters: Masters
  year: number
  canEdit: boolean
  saveClosing: (next: CashClosing, action: 'CREATE' | 'UPDATE' | 'DELETE', detail: string) => void
  // saveInspection ditambahkan di Task 3 (panel BAPK).
}

/* ---- state form penutupan (RPK) ---- */
type ClosingForm = {
  id?: string
  month: number
  closingDate: string
  closingOfficer: string
  cashBalance: string
  paper: Record<number, string>   // denom → count (string utk input)
  coins: string; bankBalance: string; activityAdvance: string; taxUnpaid: string
  differenceExplanation: string
}

const emptyPaper = (): Record<number, string> => Object.fromEntries(DENOMS.map(d => [d, '']))

export function RpkBapkPage({ closings, inspections, tx, accounts, masters, year, canEdit, saveClosing }: RpkBapkPageProps) {
  const [closingForm, setClosingForm] = useState<ClosingForm | null>(null)
  const [closingDetail, setClosingDetail] = useState<string | null>(null)

  /* View BKU bulan berjalan — sumber a/b/c (isian otomatis dari ledger). */
  const bku = useMemo(() => buildBku({ txs: tx, accounts, receipts: [], openingBalance: 0, streamId: 'main' }), [tx, accounts])
  const monthData = (m: number) => bku.months.find(x => x.month === m)

  const sorted = useMemo(() => [...closings].sort((a, b) => a.month - b.month), [closings])
  const detailClosing = closings.find(c => c.id === closingDetail) || null

  /* Penutup kas prefill: bendahara_pengeluaran_pembantu → bendahara_bopp; terverifikasi → menunggu_sk → historis → user. */
  const defaultOfficer = useMemo(() => {
    const candidates = masters.officials.flatMap(o => o.positions.map(p => ({ o, p })))
    const find = (role: string, verif: string) => candidates.find(c => c.p.role === role && c.p.verification === verif)?.o.names.canonical
    return find('bendahara_pengeluaran_pembantu', 'terverifikasi') || find('bendahara_pengeluaran_pembantu', 'menunggu_sk') || find('bendahara_pengeluaran_pembantu', 'historis')
      || find('bendahara_bopp', 'terverifikasi') || find('bendahara_bopp', 'menunggu_sk') || find('bendahara_bopp', 'historis') || ''
  }, [masters.officials])

  const openClosing = (existing?: CashClosing) => {
    if (existing) {
      setClosingForm({
        id: existing.id, month: existing.month, closingDate: existing.closingDate, closingOfficer: existing.closingOfficer,
        cashBalance: String(existing.cashBalance),
        paper: Object.fromEntries(DENOMS.map(d => [d, String(existing.paper.find(p => p.denom === d)?.count || '')])),
        coins: String(existing.coins), bankBalance: String(existing.bankBalance),
        activityAdvance: String(existing.activityAdvance), taxUnpaid: String(existing.taxUnpaid),
        differenceExplanation: existing.differenceExplanation || '',
      })
      return
    }
    const nextMonth = [...Array(12)].map((_, i) => i + 1).find(m => !closings.some(c => c.month === m)) ?? 1
    setClosingForm({
      month: nextMonth, closingDate: today(), closingOfficer: defaultOfficer, cashBalance: '',
      paper: emptyPaper(), coins: '', bankBalance: '', activityAdvance: '', taxUnpaid: '', differenceExplanation: '',
    })
  }

  const saveClosingForm = () => {
    if (!closingForm) return
    const { month } = closingForm
    // Bulan tanpa aktivitas ledger tetap boleh ditutup (a=b=c=0) — tidak diblokir.
    const md = monthData(month)
    const receiptsTotal = md?.income ?? 0
    const expensesTotal = md?.expense ?? 0
    const bkuBalance = receiptsTotal - expensesTotal
    const cashBalance = closingForm.cashBalance.trim() === '' ? bkuBalance : rupiahInput(closingForm.cashBalance)
    const paper: PaperDenom[] = DENOMS
      .map(d => ({ denom: d, count: Math.max(0, Math.floor(Number(closingForm.paper[d] || 0))) }))
      .filter(p => p.count > 0)
    const t = closingTotals({
      paper,
      coins: rupiahInput(closingForm.coins), bankBalance: rupiahInput(closingForm.bankBalance),
      activityAdvance: rupiahInput(closingForm.activityAdvance), taxUnpaid: rupiahInput(closingForm.taxUnpaid),
      cashBalance,
    })
    // Cek duplikat lebih dulu: bulan yang sudah ditutup tidak bisa ditutup/edit ganda.
    if (closings.some(c => c.month === month && c.id !== closingForm.id)) {
      return alert('RPK bulan ' + MONTH_NAMES_ID[month - 1] + ' sudah ada.')
    }
    if (t.difference !== 0 && !closingForm.differenceExplanation.trim()) {
      return alert('Selisih ' + idr(t.difference) + ' — isi "Penjelasan Perbedaan" terlebih dahulu.')
    }
    const existing = closingForm.id ? closings.find(c => c.id === closingForm.id) : undefined
    const item: CashClosing = {
      id: closingForm.id || uid(), year, month, streamId: 'main',
      closingDate: closingForm.closingDate || today(),
      closingOfficer: closingForm.closingOfficer.trim() || defaultOfficer || 'Bendahara',
      previousClosingDate: existing?.previousClosingDate ?? previousClosingDate(closings, year, month),
      receiptsTotal, expensesTotal, bkuBalance, cashBalance,
      paper, coins: rupiahInput(closingForm.coins), bankBalance: rupiahInput(closingForm.bankBalance),
      activityAdvance: rupiahInput(closingForm.activityAdvance), taxUnpaid: rupiahInput(closingForm.taxUnpaid),
      paperTotal: t.paperTotal, subTotal: t.subTotal, total: t.total, difference: t.difference,
      differenceExplanation: closingForm.differenceExplanation.trim() || undefined,
      status: existing?.status || 'draft', signedAt: existing?.signedAt,
    }
    const label = 'RPK ' + MONTH_NAMES_ID[month - 1] + ' ' + year
    saveClosing(item, closingForm.id ? 'UPDATE' : 'CREATE',
      label + ' · total ' + idr(t.total) + ' · selisih ' + idr(t.difference))
    setClosingForm(null)
  }

  const signClosing = (c: CashClosing) => {
    saveClosing({ ...c, status: 'signed', signedAt: new Date().toISOString() }, 'UPDATE',
      'RPK ' + MONTH_NAMES_ID[c.month - 1] + ' ' + c.year + ' ditandatangani')
  }

  const removeClosing = (c: CashClosing) => {
    if (!confirm('Hapus RPK ' + MONTH_NAMES_ID[c.month - 1] + ' ' + c.year + '? Tindakan ini tercatat di Audit Trail.')) return
    saveClosing(c, 'DELETE', 'RPK ' + MONTH_NAMES_ID[c.month - 1] + ' ' + c.year + ' dihapus')
  }

  return (
    <>
      <section className="panel animate-in">
        <div className="panel-head">
          <div>
            <h3>Registrasi Penutupan Kas (RPK)</h3>
            <p>a–c terisi otomatis dari ledger; rincian fisik input bendahara; selisih ≠ 0 wajib penjelasan. Satu penutupan per bulan.</p>
          </div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openClosing()}><Plus size={16} /> Tutup buku bulan</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Bulan</th><th>Tgl Penutupan</th><th className="money rule-left">a. Penerimaan</th><th className="money">b. Pengeluaran</th><th className="money">c. Saldo BKU</th><th className="money">d. Saldo Kas</th><th className="money">Total</th><th className="money">Selisih</th><th>Status</th><th style={{ width: 110, textAlign: 'center' }}>Aksi</th></tr>
            </thead>
            <tbody>
              {sorted.map(c => (
                <tr key={c.id}>
                  <td><b>{MONTH_NAMES_ID[c.month - 1]} {c.year}</b></td>
                  <td>{c.closingDate}</td>
                  <td className="money rule-left">{idr(c.receiptsTotal)}</td>
                  <td className="money">{idr(c.expensesTotal)}</td>
                  <td className="money">{idr(c.bkuBalance)}</td>
                  <td className="money">{idr(c.cashBalance)}</td>
                  <td className="money rule-left"><b>{idr(c.total)}</b></td>
                  <td className="money">{c.difference === 0 ? '0' : <b style={{ color: '#A33A2B' }}>{idr(c.difference)}</b>}</td>
                  <td><span className={c.status === 'signed' ? 'pill green' : 'pill'}>{STATUS_LABEL[c.status]}</span></td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="icon-btn" title="Detail" onClick={() => setClosingDetail(c.id)}><FileSignature size={14} /></button>
                    {canEdit && c.status === 'draft' && (
                      <>
                        <button className="icon-btn" title="Edit" onClick={() => openClosing(c)}>✎</button>
                        <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }} onClick={() => removeClosing(c)}><Trash2 size={14} /></button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!sorted.length && <p className="hint">Belum ada penutupan kas. Tutup buku bulan pertama Anda.</p>}
        </div>
      </section>

      {/* ---- modal form penutupan ---- */}
      {closingForm && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setClosingForm(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Penutupan kas" style={{ maxWidth: 640 }}>
            <div className="modal-head">
              <h2>{closingForm.id ? 'Edit' : 'Tutup buku'} — {MONTH_NAMES_ID[closingForm.month - 1]} {year}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setClosingForm(null)}>×</button>
            </div>
            <div className="grid-two">
              <div>
                <label>Bulan</label>
                <select value={String(closingForm.month)} disabled={!!closingForm.id}
                  onChange={e => setClosingForm(f => f && ({ ...f, month: Number(e.target.value) }))}>
                  {MONTH_NAMES_ID.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
                </select>
              </div>
              <Field label="Tanggal penutupan" type="date" value={closingForm.closingDate}
                onChange={v => setClosingForm(f => f && ({ ...f, closingDate: v }))} />
            </div>
            <div className="mini-row"><span>Tanggal penutupan yang lalu (rantai otomatis)</span><b>{previousClosingDate(closings, year, closingForm.month) || '—'}</b></div>

            <h4 style={{ margin: '12px 0 6px' }}>Dari ledger (otomatis)</h4>
            <div className="mini-row"><span>a. Jumlah Penerimaan</span><b>{idr(monthData(closingForm.month)?.income ?? 0)}</b></div>
            <div className="mini-row"><span>b. Jumlah Pengeluaran</span><b>{idr(monthData(closingForm.month)?.expense ?? 0)}</b></div>
            <div className="mini-row"><span>c. Saldo BKU (a − b)</span><b>{idr((monthData(closingForm.month)?.income ?? 0) - (monthData(closingForm.month)?.expense ?? 0))}</b></div>
            <Field label="d. Saldo Kas (default = c, bisa disesuaikan)" value={closingForm.cashBalance}
              onChange={v => setClosingForm(f => f && ({ ...f, cashBalance: v }))} />

            <h4 style={{ margin: '12px 0 6px' }}>Terdiri dari (rincian fisik)</h4>
            <div className="grid-two">
              {DENOMS.map(d => (
                <div key={d}>
                  <label>{idr(d)}</label>
                  <input type="number" min="0" value={closingForm.paper[d]}
                    onChange={e => setClosingForm(f => f && ({ ...f, paper: { ...f.paper, [d]: e.target.value } }))} />
                </div>
              ))}
            </div>
            <div className="grid-two">
              <Field label="Uang Logam" value={closingForm.coins} onChange={v => setClosingForm(f => f && ({ ...f, coins: v }))} />
              <Field label="Saldo Bank" value={closingForm.bankBalance} onChange={v => setClosingForm(f => f && ({ ...f, bankBalance: v }))} />
            </div>
            <div className="grid-two">
              <Field label="Uang Muka Kegiatan" value={closingForm.activityAdvance} onChange={v => setClosingForm(f => f && ({ ...f, activityAdvance: v }))} />
              <Field label="Pajak Belum Setor" value={closingForm.taxUnpaid} onChange={v => setClosingForm(f => f && ({ ...f, taxUnpaid: v }))} />
            </div>
            <Field label="Penutup kas" value={closingForm.closingOfficer}
              onChange={v => setClosingForm(f => f && ({ ...f, closingOfficer: v }))} />

            {(() => {
              const preview = closingTotals({
                paper: DENOMS.map(d => ({ denom: d, count: Math.max(0, Math.floor(Number(closingForm.paper[d] || 0))) })).filter(p => p.count > 0),
                coins: rupiahInput(closingForm.coins), bankBalance: rupiahInput(closingForm.bankBalance),
                activityAdvance: rupiahInput(closingForm.activityAdvance), taxUnpaid: rupiahInput(closingForm.taxUnpaid),
                cashBalance: closingForm.cashBalance.trim() === '' ? (monthData(closingForm.month)?.income ?? 0) - (monthData(closingForm.month)?.expense ?? 0) : rupiahInput(closingForm.cashBalance),
              })
              return (
                <>
                  <div className="mini-row"><span>JUMLAH uang kertas</span><b>{idr(preview.paperTotal)}</b></div>
                  <div className="mini-row"><span>JUMLAH (logam+bank+muka+pajak)</span><b>{idr(preview.subTotal)}</b></div>
                  <div className="balance-box"><span>TOTAL</span><b>{idr(preview.total)}</b></div>
                  <div className="mini-row"><span>Perbedaan (TOTAL − kas − bank)</span>
                    <b style={preview.difference !== 0 ? { color: '#A33A2B' } : undefined}>{idr(preview.difference)}</b></div>
                </>
              )
            })()}
            <Field label="Penjelasan Perbedaan (wajib bila selisih ≠ 0)" value={closingForm.differenceExplanation}
              onChange={v => setClosingForm(f => f && ({ ...f, differenceExplanation: v }))} />

            <button className="btn primary full" onClick={saveClosingForm}>Simpan penutupan</button>
            <button className="btn ghost full" onClick={() => setClosingForm(null)}>Batal</button>
          </div>
        </div>
      )}

      {/* ---- modal detail penutupan ---- */}
      {detailClosing && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setClosingDetail(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={'RPK ' + detailClosing.month}>
            <div className="modal-head">
              <h2>RPK {MONTH_NAMES_ID[detailClosing.month - 1]} {detailClosing.year}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setClosingDetail(null)}>×</button>
            </div>
            <div className="mini-row"><span>Status</span><b><span className={detailClosing.status === 'signed' ? 'pill green' : 'pill'}>{STATUS_LABEL[detailClosing.status]}</span></b></div>
            <div className="mini-row"><span>Tanggal penutupan</span><b>{detailClosing.closingDate}</b></div>
            <div className="mini-row"><span>Penutupan yang lalu</span><b>{detailClosing.previousClosingDate || '—'}</b></div>
            <div className="mini-row"><span>Penutup kas</span><b>{detailClosing.closingOfficer}</b></div>
            <div className="mini-row"><span>a. Penerimaan / b. Pengeluaran</span><b>{idr(detailClosing.receiptsTotal)} / {idr(detailClosing.expensesTotal)}</b></div>
            <div className="mini-row"><span>c. Saldo BKU / d. Saldo Kas</span><b>{idr(detailClosing.bkuBalance)} / {idr(detailClosing.cashBalance)}</b></div>
            {detailClosing.paper.length > 0 && (
              <div className="mini-row"><span>Pecahan kertas</span>
                <b><small>{detailClosing.paper.map(p => p.count + '×' + idr(p.denom)).join(' + ')} = {idr(detailClosing.paperTotal)}</small></b></div>
            )}
            <div className="mini-row"><span>Logam / Bank / Muka / Pajak</span>
              <b><small>{idr(detailClosing.coins)} / {idr(detailClosing.bankBalance)} / {idr(detailClosing.activityAdvance)} / {idr(detailClosing.taxUnpaid)}</small></b></div>
            <div className="balance-box"><span>TOTAL</span><b>{idr(detailClosing.total)}</b></div>
            <div className="mini-row"><span>Perbedaan</span><b>{idr(detailClosing.difference)}</b></div>
            {detailClosing.differenceExplanation && <p className="hint"><b>Penjelasan:</b> {detailClosing.differenceExplanation}</p>}
            {canEdit && detailClosing.status === 'draft' && (
              <button className="btn primary full" onClick={() => { signClosing(detailClosing); setClosingDetail(null) }}>
                <FileSignature size={15} /> Tandai ditandatangani
              </button>
            )}
            <button className="btn ghost full" onClick={() => setClosingDetail(null)}>Tutup</button>
          </div>
        </div>
      )}

      {/* Panel BAPK menyusul di Task 3. */}
      {inspections.length > 0 && (
        <section className="panel animate-in">
          <div className="panel-head"><div><h3>Berita Acara Pemeriksaan Kas (BAPK)</h3></div></div>
          <p className="hint">{inspections.length} pemeriksaan tercatat — panel lengkap menyusul di Task 3.</p>
        </section>
      )}
    </>
  )
}