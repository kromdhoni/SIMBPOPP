import { AlertTriangle, Download, Upload, ShieldCheck, RotateCcw, Save, Trash2 } from 'lucide-react'
import type { Role } from '../types'
import { rupiahInput } from '../lib/format'
import { roles } from '../lib/constants'
import type { AppSettings } from '../lib/settings'

export type AppSettingsDraft = AppSettings & { openingBalance: number }

export type PengaturanPageProps = {
  draft: AppSettingsDraft
  onDraftField: <K extends keyof AppSettingsDraft>(key: K, value: AppSettingsDraft[K]) => void
  isDirty: boolean
  onSave: () => void
  onDiscard: () => void
  onBackup: () => void
  onRestore: (file?: File) => void
  counts: { budgets: number; transactions: number; disbursements: number; inventory: number; documents: number; audit: number }
  savedAt?: string
  appName: string
  isAuthenticated: boolean
  firebaseConfigured: boolean
  onResetData: () => void
}

export function PengaturanPage({
  draft, onDraftField, isDirty, onSave, onDiscard, onBackup, onRestore, counts,
  savedAt, appName, isAuthenticated, firebaseConfigured, onResetData,
}: PengaturanPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div>
          <h3>Pengaturan Aplikasi</h3>
          <p>Identitas sekolah, tahun anggaran, preferensi, dan cadangan data.</p>
        </div>
        {savedAt && (
          <span className="pill green">Tersimpan {new Date(savedAt).toLocaleDateString('id-ID')}</span>
        )}
      </div>

      {isDirty && (
        <div className="notice" style={{ marginBottom: 16 }}>
          <AlertTriangle size={17} />
          <span>Ada perubahan yang belum disimpan. Tekan <b>Simpan Pengaturan</b> di bawah agar tidak hilang.</span>
        </div>
      )}

      <h4 className="settings-heading">Identitas aplikasi</h4>
      <div className="settings-grid">
        <div><label>Nama aplikasi</label><input value={draft.appName} onChange={e => onDraftField('appName', e.target.value)} /></div>
        <div><label>Nama sekolah</label><input value={draft.schoolName} onChange={e => onDraftField('schoolName', e.target.value)} /></div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>Judul laporan</label>
          <input value={draft.reportTitle} onChange={e => onDraftField('reportTitle', e.target.value)} />
        </div>
      </div>

      <h4 className="settings-heading">Tahun anggaran</h4>
      <div className="settings-grid">
        <div><label>Tahun anggaran aktif</label><input type="number" value={draft.year} onChange={e => onDraftField('year', Number(e.target.value))} /></div>
        <div><label>Saldo awal tahun (Rp)</label><input type="number" value={draft.openingBalance} onChange={e => onDraftField('openingBalance', rupiahInput(e.target.value))} /></div>
      </div>

      <h4 className="settings-heading">Pejabat & tanda tangan laporan</h4>
      <p className="settings-hint">Nama ini muncul di bagian bawah PDF saat Anda mengekspor laporan.</p>
      <div className="settings-grid">
        <div><label>Kepala sekolah</label><input value={draft.headmaster} placeholder="Nama kepala sekolah" onChange={e => onDraftField('headmaster', e.target.value)} /></div>
        <div><label>Bendahara</label><input value={draft.treasurer} placeholder="Nama bendahara" onChange={e => onDraftField('treasurer', e.target.value)} /></div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>Operator / pembuat laporan</label>
          <input value={draft.operatorName} placeholder="Nama petugas" onChange={e => onDraftField('operatorName', e.target.value)} />
        </div>
      </div>

      <h4 className="settings-heading">Preferensi</h4>
      <div className="settings-grid">
        <div>
          <label>Simulasi role</label>
          <select value={draft.role} onChange={e => onDraftField('role', e.target.value as Role)}>
            {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="setting-toggle">
          <label>Kurangi animasi</label>
          <label className="switch-row">
            <input type="checkbox" checked={draft.reduceMotion} onChange={e => onDraftField('reduceMotion', e.target.checked)} />
            <span>Nonaktifkan efek gerak untuk perangkat lambat</span>
          </label>
        </div>
      </div>

      <h4 className="settings-heading">Data & cadangan</h4>
      <p className="settings-hint">Data disimpan di browser perangkat ini. Unduh cadangan secara berkala agar tidak hilang.</p>
      <div className="settings-actions">
        <button className="btn ghost" onClick={onBackup}><Download size={15} /> Unduh cadangan JSON</button>
        <label className="btn ghost file-btn">
          <Upload size={15} /> Pulihkan dari cadangan
          <input type="file" accept=".json,application/json" hidden onChange={e => onRestore(e.target.files?.[0])} />
        </label>
      </div>

      <h4 className="settings-heading">Ringkasan data</h4>
      <div className="mini-row"><span>Item RKAS</span><b>{counts.budgets}</b></div>
      <div className="mini-row"><span>Transaksi</span><b>{counts.transactions}</b></div>
      <div className="mini-row"><span>Pencairan</span><b>{counts.disbursements}</b></div>
      <div className="mini-row"><span>Inventaris</span><b>{counts.inventory}</b></div>
      <div className="mini-row"><span>Dokumen</span><b>{counts.documents}</b></div>
      <div className="mini-row"><span>Aktivitas tercatat</span><b>{counts.audit}</b></div>
      <div className="mini-row"><span>Tersimpan terakhir</span><b>{savedAt ? new Date(savedAt).toLocaleString('id-ID') : '—'}</b></div>

      <div className="notice" style={{ marginTop: 18 }}>
        <ShieldCheck size={18} />
        <span><b>Mode {isAuthenticated ? 'login Firebase' : 'DEMO lokal'}.</b>{' '}
          {firebaseConfigured ? 'Konfigurasi Firebase terdeteksi.' : 'Data hanya tersimpan di browser/perangkat ini.'}</span>
      </div>

      <div className="settings-footer">
        <button className="btn ghost" onClick={onDiscard}><RotateCcw size={15} /> Batalkan perubahan</button>
        <button className="btn primary" onClick={onSave}><Save size={15} /> Simpan Pengaturan</button>
      </div>

      <button className="btn danger" onClick={onResetData}><Trash2 size={16} /> Reset data demo</button>
    </section>
  )
}