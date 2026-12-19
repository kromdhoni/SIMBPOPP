import { useMemo, useState } from 'react'
import { ShieldAlert, Download, Eye, ShieldCheck, Wrench } from 'lucide-react'
import type { Anomaly, RuleCode } from '../types'
import type { Audience } from '../lib/docs/types'
import { SearchBox } from '../components/ui'

const SEV_LABEL = { error: 'Error', warning: 'Peringatan', info: 'Info' } as const
const SEV_PILL = { error: 'pill red', warning: 'pill orange', info: 'pill' } as const
const STATUS_LABEL = { open: 'Terbuka', reviewed: 'Ditinjau', exempted: 'Dikecualikan', fixed: 'Diperbaiki' } as const
const STATUS_PILL = { open: 'pill orange', reviewed: 'pill', exempted: 'pill', fixed: 'pill green' } as const
const RULES: RuleCode[] = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11', 'R12', 'R13', 'R14', 'R15']

export type AnomaliPageProps = {
  anomalies: Anomaly[]
  year: number
  canEdit: boolean
  onRun: () => void
  onReview: (id: string, status: Anomaly['status'], note?: string) => void
  onExport: (format: 'pdf' | 'xlsx', audience: Audience) => void
}

export function AnomaliPage({ anomalies, year, canEdit, onRun, onReview, onExport }: AnomaliPageProps) {
  const [sev, setSev] = useState<string>('semua')
  const [status, setStatus] = useState<string>('semua')
  const [rule, setRule] = useState<string>('semua')
  const [query, setQuery] = useState('')
  const [audience, setAudience] = useState<Audience>('internal')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return anomalies.filter(a =>
      (sev === 'semua' || a.severity === sev) &&
      (status === 'semua' || a.status === status) &&
      (rule === 'semua' || a.ruleCode === rule) &&
      (!q || a.message.toLowerCase().includes(q) || a.evidence.toLowerCase().includes(q)),
    )
  }, [anomalies, sev, status, rule, query])

  const counts = useMemo(() => ({
    error: anomalies.filter(a => a.severity === 'error').length,
    warning: anomalies.filter(a => a.severity === 'warning').length,
    info: anomalies.filter(a => a.severity === 'info').length,
    open: anomalies.filter(a => a.status === 'open').length,
  }), [anomalies])

  const review = (a: Anomaly, st: Anomaly['status']) => {
    const note = window.prompt(st === 'fixed' ? 'Catatan (wajib): data telah diperbaiki via mutasi normal:' : st === 'exempted' ? 'Catatan pengecualian (wajib):' : 'Catatan tinjauan (opsional):', a.resolutionNote || '')
    if (note === null) return
    if ((st === 'fixed' || st === 'exempted') && !note.trim()) return alert('Catatan wajib diisi untuk status ini.')
    onReview(a.id, st, note.trim() || undefined)
  }

  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div>
          <h3>Antrean Anomali (R1–R15) — {year}</h3>
          <p>Mesin validasi MENANDAI temuan — tidak pernah memperbaiki data. Perbaikan dilakukan lewat mutasi normal (tercatat audit), lalu tandai "Sudah diperbaiki".</p>
        </div>
        <div className="actions">
          {canEdit && <button className="btn primary" onClick={onRun}><ShieldAlert size={16} /> Periksa Pembukuan</button>}
          <select value={audience} onChange={e => setAudience(e.target.value as Audience)} aria-label="Audience ekspor">
            <option value="internal">Internal</option>
            <option value="dinas">Dinas</option>
          </select>
          <button className="btn ghost" onClick={() => onExport('pdf', audience)}><Download size={15} /> PDF</button>
          <button className="btn ghost" onClick={() => onExport('xlsx', audience)}><Download size={15} /> XLSX</button>
        </div>
      </div>

      <div className="stats" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 12 }}>
        <div className="stat"><span>Error</span><strong style={{ color: '#A33A2B' }}>{counts.error}</strong></div>
        <div className="stat"><span>Peringatan</span><strong>{counts.warning}</strong></div>
        <div className="stat"><span>Info</span><strong>{counts.info}</strong></div>
        <div className="stat"><span>Terbuka</span><strong>{counts.open}</strong></div>
      </div>

      <SearchBox value={query} onChange={setQuery} placeholder="Cari pesan atau bukti anomali..." />
      <div className="filter-bar" style={{ marginBottom: 10 }}>
        <select value={sev} onChange={e => setSev(e.target.value)} aria-label="Filter severity">
          <option value="semua">Semua severity</option>
          <option value="error">Error</option>
          <option value="warning">Peringatan</option>
          <option value="info">Info</option>
        </select>
        <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Filter status">
          <option value="semua">Semua status</option>
          <option value="open">Terbuka</option>
          <option value="reviewed">Ditinjau</option>
          <option value="exempted">Dikecualikan</option>
          <option value="fixed">Diperbaiki</option>
        </select>
        <select value={rule} onChange={e => setRule(e.target.value)} aria-label="Filter aturan">
          <option value="semua">Semua aturan</option>
          {RULES.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Kode</th><th>Severity</th><th>Pesan</th><th>Bukti</th><th>Entitas</th><th>Status</th><th style={{ width: 150, textAlign: 'center' }}>Aksi</th></tr>
          </thead>
          <tbody>
            {filtered.map(a => (
              <tr key={a.id}>
                <td><b>{a.ruleCode}</b></td>
                <td><span className={SEV_PILL[a.severity]}>{SEV_LABEL[a.severity]}</span></td>
                <td>{a.message}</td>
                <td><small style={{ fontFamily: 'monospace' }}>{a.evidence}</small></td>
                <td><small>{a.entityRefs.map(e => e.type + ':' + e.id.slice(0, 8)).join(', ')}</small></td>
                <td><span className={STATUS_PILL[a.status]}>{STATUS_LABEL[a.status]}</span>{a.resolutionNote && <><br /><small>{a.resolutionNote}</small></>}</td>
                <td style={{ textAlign: 'center' }}>
                  {a.status === 'open' && (
                    <>
                      <button className="icon-btn" title="Tandai ditinjau" onClick={() => review(a, 'reviewed')}><Eye size={14} /></button>
                      <button className="icon-btn" title="Kecualikan" onClick={() => review(a, 'exempted')}><ShieldCheck size={14} /></button>
                      {canEdit && <button className="icon-btn" title="Sudah diperbaiki" onClick={() => review(a, 'fixed')}><Wrench size={14} /></button>}
                    </>
                  )}
                  {a.status !== 'open' && <span className="muted-dash">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="hint">{anomalies.length ? 'Tidak ada temuan yang cocok dengan filter.' : 'Belum ada temuan. Klik "Periksa Pembukuan" untuk menjalankan validasi R1–R15.'}</p>}
      </div>
    </section>
  )
}