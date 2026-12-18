import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import {
  LayoutDashboard, Wallet, BookOpen, Receipt, Package, FolderOpen, FileBarChart, History,
  Settings, LogOut, Plus, Search, Download, Trash2, ArrowDownToLine, ArrowUpFromLine, Menu,
  ShieldCheck, Building2, AlertTriangle, Boxes, ChevronRight, Check, Clipboard, FileText,
  Paperclip, Link2, Link2Off, Calendar, Filter, Undo2, Pencil, Save, RotateCcw,
  Database, Upload, CheckCircle2, X,
} from 'lucide-react'
import type { AppData, Role, Transaction, BudgetItem, Disbursement, InventoryItem, DocumentItem } from './types'
import { loadData, saveData, log } from './lib/store'
import { idr, today, uid, balance, rupiahInput } from './lib/format'
import { loadSettings, saveSettings, SETTINGS_KEY, type AppSettings } from './lib/settings'
import { firebaseConfigured } from './lib/firebase'
import { useAuth } from './context/AuthContext'

type Page =
  | 'Dashboard' | 'RKAS' | 'Transaksi' | 'BKU' | 'Pencairan'
  | 'Pengadaan & Inventaris' | 'Arsip Digital' | 'Laporan' | 'Audit Trail' | 'Pengaturan'

type EditKind = 'budget' | 'transaction' | 'disbursement' | 'inventory'

const nav: { name: Page; icon: any }[] = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'RKAS', icon: BookOpen },
  { name: 'Transaksi', icon: Receipt },
  { name: 'BKU', icon: Wallet },
  { name: 'Pencairan', icon: ArrowDownToLine },
  { name: 'Pengadaan & Inventaris', icon: Package },
  { name: 'Arsip Digital', icon: FolderOpen },
  { name: 'Laporan', icon: FileBarChart },
  { name: 'Audit Trail', icon: History },
  { name: 'Pengaturan', icon: Settings },
]

const roles: Record<Role, string> = {
  admin: 'Administrator',
  operator: 'Operator',
  bendahara: 'Bendahara',
  kepala_sekolah: 'Kepala Sekolah',
}

const blank: AppData = {
  openingBalance: 0,
  budgets: [],
  transactions: [],
  disbursements: [],
  inventory: [],
  documents: [],
  audit: [],
}

const BURGUNDY_RGB: [number, number, number] = [110, 17, 34]

/* Alur status pencairan — dipakai form modal dan dropdown cepat di tabel. */
const DISB_STATUSES = ['direncanakan', 'diajukan', 'diproses', 'dicairkan', 'perlu tindak lanjut']

// Grafik dimuat terpisah agar halaman lain tidak ikut menanggung bobot recharts.
const CashFlowChart = lazy(() => import('./components/CashFlowChart'))

/* ==========================================================================
   PENCATATAN & EKSPOR
   jsPDF dan XLSX dimuat secara dinamis (lazy) hanya ketika tombol export
   ditekan — sehingga halaman tetap ringan saat dibuka.
   ========================================================================== */

type PdfMeta = { schoolName?: string; appName?: string; signatories?: string[] }

const exportPdf = async (
  title: string, headers: string[], rows: any[][], fileName: string, meta?: PdfMeta,
) => {
  const { default: jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  doc.setFontSize(16)
  doc.text(title, 14, 15)
  doc.setFontSize(9)
  doc.text((meta?.appName || 'SIMBOPP YPM') + ' · ' + (meta?.schoolName || 'SMK YPM 14 Sumobito') + ' · ' + today(), 14, 22)
  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: BURGUNDY_RGB, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 7, cellPadding: 3 },
    margin: { top: 28, bottom: meta?.signatories?.length ? 34 : 16 },
  })
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(7)
    doc.text('Halaman ' + i + ' dari ' + pages, pageW - 14, pageH - 6, { align: 'right' })
    if (meta?.signatories?.length) {
      doc.setFontSize(8)
      meta.signatories.forEach((line, idx) => {
        if (line) doc.text(line, 14, pageH - 22 + idx * 6)
      })
    }
  }
  doc.save(fileName + '.pdf')
}

const exportXlsx = async (title: string, headers: string[], rows: any[][], fileName: string) => {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31))
  XLSX.writeFile(wb, fileName + '.xlsx')
}

const exportCsv = (rows: any[], name: string) => {
  if (!rows.length) {
    alert('Tidak ada data untuk diekspor.')
    return
  }
  const cols = Object.keys(rows[0])
  const csv = [cols.join(';'), ...rows.map(r => cols.map(c => JSON.stringify(r[c] ?? '')).join(';'))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

const dateInRange = (d: string, from?: string, to?: string) => {
  if (from && d < from) return false
  if (to && d > to) return false
  return true
}

/* ==========================================================================
   RAMP NADA SEBELAS TINGKAT (raise dari ZONE-SHEETS)
   Realisasi di atas plan ditandai arsir silang 90 derajat, bukan warna tambahan.
   ========================================================================== */

const RAMP_STEPS = 11
const rampFill = (pct: number) => Math.min(RAMP_STEPS, Math.max(0, Math.round((pct / 100) * RAMP_STEPS)))

function RampMeter({ pct, label, style }: { pct: number; label?: string; style?: React.CSSProperties }) {
  const over = pct > 100
  const filled = rampFill(pct)
  return (
    <div className="ramp-wrap" style={style}>
      <div className="ramp-label">
        <b>{Math.round(pct)}%</b>
        <span>{label || 'Realisasi belanja'}</span>
      </div>
      <div
        className={'ramp' + (over ? ' over' : '')}
        role="img"
        aria-label={`Realisasi ${Math.round(pct)} persen${over ? ', di atas rencana' : ''}`}
      >
        {Array.from({ length: RAMP_STEPS }, (_, i) => (
          <i key={i} style={{ background: i < filled ? `rgba(110,17,34,${0.18 + (i / RAMP_STEPS) * 0.82})` : undefined }} />
        ))}
      </div>
      {over && (
        <div className="ramp-conflict">
          <AlertTriangle size={13} /> Realisasi melampaui rencana
        </div>
      )}
    </div>
  )
}

/* ==========================================================================
   PENANDA STATUS PENCAIRAN YANG BERUBAH (raise dari GATE-BOARD)
   ========================================================================== */

const SEEN_KEY = 'simbopp-ypm-seen-stages-v1'
const loadSeen = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') } catch { return {} }
}
const saveSeen = (v: Record<string, string>) => {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(v)) } catch { /* abaikan */ }
}

/* ==========================================================================
   KOMPONEN KECIL
   ========================================================================== */

function Field({
  label, value, onChange, type = 'text', placeholder,
}: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Boxes size={28} />
      <b>{text}</b>
    </div>
  )
}

function PeriodFilter({
  from, to, onFrom, onTo,
}: { from?: string; to?: string; onFrom: (v?: string) => void; onTo: (v?: string) => void }) {
  return (
    <div className="filter-bar">
      <span className="filter-label"><Filter size={13} /> Periode</span>
      <input type="date" aria-label="Dari tanggal" value={from || ''} onChange={e => onFrom(e.target.value || undefined)} />
      <span className="filter-sep">s.d.</span>
      <input type="date" aria-label="Sampai tanggal" value={to || ''} onChange={e => onTo(e.target.value || undefined)} />
      {(from || to) && (
        <button className="btn ghost" onClick={() => { onFrom(undefined); onTo(undefined) }}>Reset</button>
      )}
    </div>
  )
}

/* Kotak pencarian per halaman — nilai disimpan per halaman agar tidak ikut
   tersaring saat pindah menu. */
function SearchBox({
  value, onChange, placeholder,
}: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="search">
      <Search size={16} />
      <input placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
      {value && (
        <button className="icon-btn" aria-label="Hapus pencarian" onClick={() => onChange('')}>
          <X size={14} />
        </button>
      )}
    </div>
  )
}

/* Pengurutan kolom tabel: klik header untuk sort, klik lagi untuk arah sebaliknya. */
function useSortable<T>(
  rows: T[],
  defaultKey: string,
  getVal?: (row: T, key: string) => any,
  defaultDir: 1 | -1 = -1,
) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: defaultKey, dir: defaultDir })
  const sorted = useMemo(() => {
    const val = getVal || ((r: T, k: string) => (r as any)[k])
    return [...rows].sort((a, b) => {
      const va = val(a, sort.key)
      const vb = val(b, sort.key)
      const cmp = typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va ?? '').localeCompare(String(vb ?? ''), 'id-ID')
      return cmp * sort.dir
    })
  }, [rows, sort, getVal])
  const toggle = (key: string) =>
    setSort(s => (s.key === key ? { key, dir: (s.dir * -1) as 1 | -1 } : { key, dir: 1 }))
  const th = (key: string, label: string, className = '', style?: any) => (
    <th
      className={(className ? className + ' ' : '') + 'sortable' + (sort.key === key ? ' sorted' : '')}
      style={{ cursor: 'pointer', userSelect: 'none', ...(style || {}) }}
      onClick={() => toggle(key)}
      title="Klik untuk mengurutkan"
    >
      {label}
      {sort.key === key && <span className="sort-arrow">{sort.dir === 1 ? '▲' : '▼'}</span>}
    </th>
  )
  return { sorted, th }
}

function DocPicker({
  documents, selected, onToggle,
}: { documents: DocumentItem[]; selected: string[]; onToggle: (id: string) => void }) {
  if (!documents.length) {
    return <p className="hint">Belum ada dokumen di arsip. Unggah bukti di menu <b>Arsip Digital</b> terlebih dahulu.</p>
  }
  return (
    <div className="doc-picker">
      {documents.map(d => {
        const on = selected.includes(d.id)
        return (
          <button
            type="button"
            key={d.id}
            className={'doc-chip' + (on ? ' on' : '')}
            onClick={() => onToggle(d.id)}
            aria-pressed={on}
          >
            <Paperclip size={12} /> {d.name}
          </button>
        )
      })}
    </div>
  )
}

function LoginScreen({
  onLogin, settings,
}: { onLogin: (email: string, password: string) => Promise<void>; settings: AppSettings }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onLogin(email, password)
    } catch (err: any) {
      setError(err.message || 'Login gagal.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="login-wrap">
      <div className="login-card">
        <img src="/logo.png" alt="Logo BPOPP YPM" className="login-logo" />
        <h2>{settings.appName}</h2>
        <p className="login-sub">{settings.schoolName} · Sistem Administrasi BPOPP</p>
        <form onSubmit={submit}>
          <div className="field">
            <label>Email</label>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder="nama@sekolah.id" autoComplete="username" />
          </div>
          <div className="field">
            <label>Kata sandi</label>
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" autoComplete="current-password" />
          </div>
          {error && (
            <div className="notice" style={{ marginBottom: 12 }}>
              <AlertTriangle size={16} /><span>{error}</span>
            </div>
          )}
          <button className="btn primary full" disabled={busy}>{busy ? 'Memproses...' : 'Masuk'}</button>
        </form>
        <small className="login-hint">
          Gunakan akun yang didaftarkan admin sekolah pada Firebase Authentication.
        </small>
      </div>
    </div>
  )
}

function App() {
  const auth = useAuth()
  const isAuthenticated = auth?.isAuthenticated ?? false
  const authUser = auth?.user ?? null
  const authLogin = auth?.login ?? (async () => {})
  const authLogout = auth?.logout ?? (async () => {})

  const [data, setData] = useState<AppData>(loadData)
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const [draft, setDraft] = useState<AppSettings & { openingBalance: number }>(() => ({
    ...loadSettings(), openingBalance: loadData().openingBalance,
  }))
  const [toast, setToast] = useState<string | null>(null)
  const [page, setPage] = useState<Page>('Dashboard')
  const [queries, setQueries] = useState<Partial<Record<Page, string>>>({})
  const query = queries[page] || ''
  const setQuery = (v: string) => setQueries(p => ({ ...p, [page]: v }))
  const [show, setShow] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [form, setForm] = useState<Record<string, string>>({})
  const [seenStages, setSeenStages] = useState<Record<string, string>>(loadSeen)
  const [editKind, setEditKind] = useState<EditKind | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [dateFrom, setDateFrom] = useState<string | undefined>(undefined)
  const [dateTo, setDateTo] = useState<string | undefined>(undefined)

  const role = settings.role
  const year = settings.year
  const setRole = (r: Role) => {
    const next = { ...settings, role: r }
    setSettings(next); saveSettings(next); setDraft(d => ({ ...d, role: r }))
  }
  const setYear = (y: number) => {
    const next = { ...settings, year: y }
    setSettings(next); saveSettings(next); setDraft(d => ({ ...d, year: y }))
  }

  useEffect(() => saveData(data), [data])
  useEffect(() => saveSeen(seenStages), [seenStages])
  useEffect(() => {
    document.title = settings.appName
    document.documentElement.classList.toggle('reduce-motion', settings.reduceMotion)
  }, [settings.appName, settings.reduceMotion])
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(id)
  }, [toast])
  useEffect(() => {
    if (!mobile) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobile(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobile])
  useEffect(() => {
    if (mobile) document.body.classList.add('drawer-open')
    else document.body.classList.remove('drawer-open')
    return () => document.body.classList.remove('drawer-open')
  }, [mobile])

  const user = isAuthenticated ? (authUser?.email || 'Pengguna') : (settings.operatorName || 'Operator Demo')
  const canEdit = role !== 'kepala_sekolah'

  /* ----- data turunan ----- */
  const tx = useMemo(() => data.transactions.filter(t => t.year === year), [data.transactions, year])
  const posted = useMemo(() => tx.filter(t => t.status === 'posted'), [tx])
  const received = posted.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const spent = posted.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const planned = data.budgets
    .filter(b => b.year === year && b.status !== 'archived')
    .reduce((s, b) => s + b.volume * b.unitPrice, 0)
  const current = balance(data.openingBalance, tx)
  const budgetsThisYear = data.budgets.filter(b => b.year === year)
  const disbThisYear = data.disbursements.filter(d => d.year === year)
  const q = query.toLowerCase()
  const filteredTx = tx
    .filter(t => dateInRange(t.date, dateFrom, dateTo))
    .filter(t => (t.description + ' ' + t.category + ' ' + (t.vendor || '')).toLowerCase().includes(q))
  const filteredBudgets = budgetsThisYear
    .filter(b => (b.code + ' ' + b.component + ' ' + b.description).toLowerCase().includes(q))
  const filteredDisb = disbThisYear
    .filter(d => dateInRange(d.appliedDate, dateFrom, dateTo))
    .filter(d => (d.stage + ' ' + (d.component || '') + ' ' + (d.note || '')).toLowerCase().includes(q))
  const filteredInv = data.inventory
    .filter(x => (x.code + ' ' + x.name + ' ' + x.specification + ' ' + x.location + ' ' + x.person).toLowerCase().includes(q))
  const filteredAudit = data.audit
    .filter(a => (a.actor + ' ' + a.role + ' ' + a.action + ' ' + a.entity + ' ' + a.detail).toLowerCase().includes(q))
  const unrealisasi = tx.filter(t => t.status === 'posted' && !t.reported)
  /* ringkasan kas hari ini untuk strip di Dashboard */
  const t0 = today()
  const todayTx = posted.filter(t => t.date === t0)
  const inToday = todayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const outToday = todayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)

  const editItem = useMemo(() => {
    if (!editId || !editKind) return null
    if (editKind === 'budget') return data.budgets.find(b => b.id === editId) || null
    if (editKind === 'transaction') return data.transactions.find(t => t.id === editId) || null
    if (editKind === 'disbursement') return data.disbursements.find(d => d.id === editId) || null
    if (editKind === 'inventory') return data.inventory.find(x => x.id === editId) || null
    return null
  }, [data, editId, editKind])

  const realizationOf = (budgetId: string) =>
    posted.filter(t => t.type === 'expense' && t.budgetId === budgetId).reduce((s, t) => s + t.amount, 0)

  const chart = Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, '0')
    return {
      month: new Date(year, i, 1).toLocaleString('id-ID', { month: 'short' }),
      masuk: posted.filter(t => t.type === 'income' && t.date.slice(5, 7) === m).reduce((s, t) => s + t.amount, 0),
      keluar: posted.filter(t => t.type === 'expense' && t.date.slice(5, 7) === m).reduce((s, t) => s + t.amount, 0),
    }
  })

  /* ----- helper formulir ----- */
  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))
  const mutate = (next: AppData, action: string, entity: string, detail: string) =>
    setData(log(next, user, role, action, entity, detail))

  const selectedDocIds = useMemo(() => {
    const raw = form.docIds !== undefined
      ? form.docIds
      : editKind === 'transaction' ? (editItem as Transaction | null)?.documentIds?.join('|') || '' : ''
    return raw.split('|').filter(Boolean)
  }, [form.docIds, editKind, editItem])

  const toggleFormDoc = (id: string) => {
    const cur = selectedDocIds
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
    set('docIds', next.join('|'))
  }

  /* ----- tambah data ----- */
  const addTx = () => {
    const amount = rupiahInput(form.amount || '0')
    if (!form.description || amount <= 0) return alert('Uraian dan nominal wajib diisi.')
    const item: Transaction = {
      id: uid(), year, date: form.date || today(),
      type: (form.type as any) || 'expense',
      description: form.description,
      category: form.category || 'Operasional',
      budgetId: form.budgetId || undefined,
      amount,
      method: form.method || 'Transfer',
      vendor: form.vendor,
      receiptNo: form.receiptNo,
      documentIds: selectedDocIds,
      status: 'posted',
      createdAt: new Date().toISOString(),
      createdBy: user,
    }
    mutate({ ...data, transactions: [item, ...data.transactions] }, 'CREATE', 'transaction', item.description + ' · ' + idr(amount))
    setForm({}); setShow(false)
  }

  const addBudget = () => {
    const volume = Number(form.volume || 1)
    const unitPrice = rupiahInput(form.unitPrice || '0')
    if (!form.description || unitPrice <= 0) return alert('Uraian dan harga satuan wajib diisi.')
    const item: BudgetItem = {
      id: uid(), year,
      code: form.code || 'RKAS-' + (data.budgets.length + 1).toString().padStart(3, '0'),
      component: form.component || 'Belum diklasifikasikan',
      description: form.description, volume, unit: form.unit || 'unit', unitPrice,
      status: 'active', createdAt: new Date().toISOString(),
    }
    mutate({ ...data, budgets: [item, ...data.budgets] }, 'CREATE', 'budget', item.description)
    setForm({}); setShow(false)
  }

  const addDisbursement = () => {
    const amount = rupiahInput(form.amount || '0')
    if (!form.stage || amount <= 0) return alert('Tahap dan nominal wajib diisi.')
    const d: Disbursement = {
      id: uid(), year, stage: form.stage,
      appliedDate: form.appliedDate || today(), paidDate: form.paidDate,
      amount, status: form.status || 'direncanakan', note: form.note,
      budgetId: form.budgetId || undefined, component: form.component || undefined,
    }
    mutate({ ...data, disbursements: [d, ...data.disbursements] }, 'CREATE', 'disbursement', d.stage)
    setForm({}); setShow(false)
  }

  const addInventory = () => {
    if (!form.name) return alert('Nama barang wajib diisi.')
    const item: InventoryItem = {
      id: uid(), code: form.code || 'INV-' + Date.now(), name: form.name,
      specification: form.specification || '', acquiredDate: form.acquiredDate || today(),
      value: rupiahInput(form.value || '0'), source: form.source || 'BPOPP',
      location: form.location || 'Belum ditentukan', condition: form.condition || 'Baik', person: form.person || '',
    }
    mutate({ ...data, inventory: [item, ...data.inventory] }, 'CREATE', 'inventory', item.name)
    setForm({}); setShow(false)
  }

  const addDocument = (file?: File) => {
    if (!file) return
    if (file.size > 10 * 1024 * 1024) return alert('Ukuran file maksimal 10 MB.')
    const allowed = ['application/pdf', 'image/jpeg', 'image/png']
    if (!allowed.includes(file.type)) return alert('Demo menerima PDF, JPG, PNG.')
    const reader = new FileReader()
    reader.onload = () => {
      const d: DocumentItem = {
        id: uid(), name: form.name || file.name, category: form.category || 'Nota/Kuitansi',
        date: form.date || today(), fileName: file.name,
        relatedId: form.relatedId || undefined,
        dataUrl: String(reader.result),
      }
      const next: AppData = { ...data, documents: [d, ...data.documents] }
      if (d.relatedId) {
        next.transactions = next.transactions.map(t =>
          t.id === d.relatedId ? { ...t, documentIds: [...new Set([...(t.documentIds || []), d.id])] } : t)
      }
      mutate(next, 'UPLOAD', 'document', d.name)
      setShow(false); setForm({})
    }
    reader.readAsDataURL(file)
  }

  /* ----- edit / hapus ----- */
  const startEdit = (kind: EditKind, id: string) => { setEditKind(kind); setEditId(id); setForm({}); setShow(true) }
  const cancelEdit = () => { setEditKind(null); setEditId(null); setForm({}); setShow(false) }

  const saveEdit = () => {
    if (!editItem || !editKind) return
    const next: AppData = { ...data }
    // Modal menampilkan nilai dari editItem; form hanya berisi field yang disentuh pengguna.
    // pick() memakai nilai tersimpan untuk field yang tidak diubah.
    const pick = (k: string, fallback: any) => (form[k] === undefined ? fallback : form[k])
    const money = (k: string, fallback: number) => (form[k] === undefined ? fallback : rupiahInput(form[k]))

    if (editKind === 'budget') {
      const b = editItem as BudgetItem
      const description = pick('description', b.description)
      const price = money('unitPrice', b.unitPrice)
      if (!description || price <= 0) return alert('Uraian dan harga satuan wajib diisi.')
      next.budgets = next.budgets.map(x => x.id === b.id ? {
        ...b,
        code: pick('code', b.code),
        component: pick('component', b.component),
        description,
        volume: Number(pick('volume', String(b.volume))) || b.volume,
        unit: pick('unit', b.unit),
        unitPrice: price,
      } : x)
      mutate(next, 'UPDATE', 'budget', description + ' · diubah')
    }

    if (editKind === 'transaction') {
      const t = editItem as Transaction
      const description = pick('description', t.description)
      const amount = money('amount', t.amount)
      if (!description || amount <= 0) return alert('Uraian dan nominal wajib diisi.')
      next.transactions = next.transactions.map(x => x.id === t.id ? {
        ...t,
        date: pick('date', t.date),
        type: pick('type', t.type),
        description,
        category: pick('category', t.category),
        budgetId: pick('budgetId', t.budgetId) || undefined,
        amount,
        method: pick('method', t.method),
        vendor: pick('vendor', t.vendor),
        receiptNo: pick('receiptNo', t.receiptNo),
        documentIds: selectedDocIds,
      } : x)
      mutate(next, 'UPDATE', 'transaction', description + ' · diubah')
    }

    if (editKind === 'disbursement') {
      const d = editItem as Disbursement
      const stage = pick('stage', d.stage)
      const amount = money('amount', d.amount)
      if (!stage || amount <= 0) return alert('Tahap dan nominal wajib diisi.')
      next.disbursements = next.disbursements.map(x => x.id === d.id ? {
        ...d,
        stage,
        appliedDate: pick('appliedDate', d.appliedDate),
        paidDate: pick('paidDate', d.paidDate),
        amount,
        status: pick('status', d.status),
        note: pick('note', d.note),
        budgetId: pick('budgetId', d.budgetId) || undefined,
        component: pick('component', d.component) || undefined,
      } : x)
      mutate(next, 'UPDATE', 'disbursement', stage + ' · diubah')
    }

    if (editKind === 'inventory') {
      const x = editItem as InventoryItem
      const name = pick('name', x.name)
      if (!name) return alert('Nama barang wajib diisi.')
      next.inventory = next.inventory.map(i => i.id === x.id ? {
        ...x,
        code: pick('code', x.code),
        name,
        specification: pick('specification', x.specification),
        acquiredDate: pick('acquiredDate', x.acquiredDate),
        value: money('value', x.value),
        source: pick('source', x.source),
        location: pick('location', x.location),
        condition: pick('condition', x.condition),
        person: pick('person', x.person),
      } : i)
      mutate(next, 'UPDATE', 'inventory', name + ' · diubah')
    }

    cancelEdit()
  }

  const removeItem = (kind: EditKind | 'document', id: string) => {
    const labels: Record<string, string> = {
      budget: 'item RKAS', transaction: 'transaksi', disbursement: 'data pencairan',
      inventory: 'barang inventaris', document: 'dokumen',
    }
    if (!confirm('Hapus ' + (labels[kind] || 'item') + ' ini? Tindakan ini tercatat di Audit Trail.')) return
    const next: AppData = { ...data }
    if (kind === 'budget') next.budgets = next.budgets.filter(b => b.id !== id)
    if (kind === 'transaction') next.transactions = next.transactions.filter(t => t.id !== id)
    if (kind === 'disbursement') next.disbursements = next.disbursements.filter(d => d.id !== id)
    if (kind === 'inventory') next.inventory = next.inventory.filter(x => x.id !== id)
    if (kind === 'document') next.documents = next.documents.filter(doc => doc.id !== id)
    mutate(next, 'DELETE', kind, id)
    cancelEdit()
  }

  const markBudgetReported = (id: string, reported: boolean) => {
    setData(log(
      { ...data, budgets: data.budgets.map(b => b.id === id ? { ...b, reported } : b) },
      user, role, 'UPDATE', 'budget',
      reported ? 'Tandai sudah dilaporkan' : 'Tandai belum dilaporkan',
    ))
  }

  const markTxReported = (id: string, reported: boolean) => {
    setData(log(
      { ...data, transactions: data.transactions.map(t => t.id === id ? { ...t, reported } : t) },
      user, role, 'UPDATE', 'transaction',
      reported ? 'Tandai sudah dilaporkan' : 'Tandai belum dilaporkan',
    ))
  }

  /* Aksi cepat: ubah status pencairan langsung dari tabel tanpa membuka form. */
  const setDisbStatus = (id: string, status: string) => {
    const d = data.disbursements.find(x => x.id === id)
    if (!d || d.status === status) return
    const next: AppData = {
      ...data,
      disbursements: data.disbursements.map(x => x.id === id
        ? { ...x, status, paidDate: status === 'dicairkan' ? (x.paidDate || today()) : x.paidDate }
        : x),
    }
    mutate(next, 'UPDATE', 'disbursement', (d.stage || 'Pencairan') + ' → status ' + status)
    setSeenStages(s => ({ ...s, [id]: status }))
    setToast('Status ' + (d.stage || 'pencairan') + ' diubah menjadi "' + status + '"')
  }

  const unlinkDoc = (txId: string, docId: string) => {
    setData(log(
      { ...data, transactions: data.transactions.map(t => t.id === txId ? { ...t, documentIds: (t.documentIds || []).filter(x => x !== docId) } : t) },
      user, role, 'UPDATE', 'transaction', 'Lepas lampiran dokumen',
    ))
  }

  const linkDocToTx = (docId: string, txId: string) => {
    setData(log(
      {
        ...data,
        transactions: data.transactions.map(t => t.id === txId ? { ...t, documentIds: [...new Set([...(t.documentIds || []), docId])] } : t),
        documents: data.documents.map(d => d.id === docId ? { ...d, relatedId: txId } : d),
      },
      user, role, 'UPDATE', 'document', 'Hubungkan dokumen ke transaksi',
    ))
  }

  /* ----- status pencairan yang berubah ----- */
  const changedStages = useMemo(() => {
    const out: Record<string, boolean> = {}
    data.disbursements.forEach(d => {
      const last = seenStages[d.id]
      if (last !== undefined && last !== d.status) out[d.id] = true
    })
    return out
  }, [data.disbursements, seenStages])
  const acknowledgeStage = (d: Disbursement) => setSeenStages(s => ({ ...s, [d.id]: d.status }))

  /* ----- baris rekap BKU ----- */
  const bkuRows = (): [string, string, number, number, number][] => {
    let s = data.openingBalance
    const rows: [string, string, number, number, number][] = [['', 'Saldo awal', 0, 0, data.openingBalance]]
    ;[...posted]
      .filter(t => dateInRange(t.date, dateFrom, dateTo))
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach(t => {
        s += t.type === 'income' ? t.amount : -t.amount
        rows.push([t.date, t.description, t.type === 'income' ? t.amount : 0, t.type === 'expense' ? t.amount : 0, s])
      })
    return rows
  }

  /* ----- pengurutan kolom tabel (klik header untuk sort) ----- */
  const rkasSort = useSortable(filteredBudgets, 'code', (b: BudgetItem, k) =>
    k === 'pagu' ? b.volume * b.unitPrice
      : k === 'realisasi' ? realizationOf(b.id)
      : k === 'sisa' ? b.volume * b.unitPrice - realizationOf(b.id)
      : k === 'pct' ? (b.volume * b.unitPrice ? realizationOf(b.id) / (b.volume * b.unitPrice) : 0)
      : (b as any)[k], 1)
  const bkuSort = useSortable(bkuRows(), '0', (r, k) => r[Number(k) as 0 | 1 | 2 | 3 | 4], 1)
  const disbSort = useSortable(filteredDisb, 'appliedDate')
  const invSort = useSortable(filteredInv, 'code', undefined, 1)
  const unrepSort = useSortable(unrealisasi, 'date')
  const auditSort = useSortable(filteredAudit, 'at')

  /* ----- pengaturan, cadangan & pemulihan ----- */
  const setDraftField = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft(d => ({ ...d, [k]: v }))

  const isDirty = useMemo(() => {
    const { openingBalance, ...rest } = draft
    return JSON.stringify(rest) !== JSON.stringify(settings) || openingBalance !== data.openingBalance
  }, [draft, settings, data.openingBalance])

  const saveAllSettings = () => {
    if (!draft.appName.trim() || !draft.schoolName.trim()) {
      return alert('Nama aplikasi dan nama sekolah wajib diisi.')
    }
    if (!Number.isFinite(draft.year) || draft.year < 2000 || draft.year > 2100) {
      return alert('Tahun anggaran harus antara 2000 dan 2100.')
    }
    const { openingBalance, ...next } = draft
    const stamped: AppSettings = { ...next, savedAt: new Date().toISOString() }
    setSettings(stamped)
    saveSettings(stamped)
    if (openingBalance !== data.openingBalance) {
      setData(log(
        { ...data, openingBalance }, user, stamped.role, 'UPDATE', 'opening_balance',
        'Saldo awal diubah menjadi ' + idr(openingBalance),
      ))
    }
    setDraft({ ...stamped, openingBalance })
    setToast('Pengaturan berhasil disimpan')
  }

  const discardDraft = () => {
    setDraft({ ...settings, openingBalance: data.openingBalance })
    setToast('Perubahan dibatalkan')
  }

  const backupData = () => {
    const payload = {
      aplikasi: settings.appName,
      versi: 1,
      dieksporPada: new Date().toISOString(),
      pengaturan: settings,
      data,
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
    a.download = 'cadangan-simbopp-' + today() + '.json'
    a.click()
    URL.revokeObjectURL(a.href)
    setToast('Cadangan berhasil diunduh')
  }

  const restoreData = (file?: File) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        const d = parsed?.data
        if (!d || !Array.isArray(d.transactions) || !Array.isArray(d.budgets) || !Array.isArray(d.audit)) {
          throw new Error('format cadangan tidak dikenali')
        }
        if (!confirm('Pulihkan data dari cadangan? Data saat ini akan ditimpan.')) return
        const s: AppSettings = { ...settings, ...(parsed.pengaturan || {}) }
        const restored: AppData = { ...blank, ...d }
        setData(restored)
        setSettings(s)
        saveSettings(s)
        setDraft({ ...s, openingBalance: restored.openingBalance })
        setToast('Data berhasil dipulihkan')
      } catch (e: any) {
        alert('Gagal memulihkan cadangan: ' + (e?.message || 'file tidak valid'))
      }
    }
    reader.readAsText(file)
  }

  const pdfMeta: PdfMeta = {
    appName: settings.appName,
    schoolName: settings.schoolName,
    signatories: [
      settings.operatorName ? 'Dibuat oleh: ' + settings.operatorName : '',
      settings.treasurer ? 'Bendahara: ' + settings.treasurer : '',
      settings.headmaster ? 'Mengetahui, Kepala Sekolah: ' + settings.headmaster : '',
    ].filter(Boolean),
  }

  const statCard = (label: string, value: string, Icon: any, sub: string, spine?: boolean) => (
    <div className={spine ? 'stat spine' : 'stat'}>
      <div className="stat-top"><span>{label}</span><i><Icon size={15} /></i></div>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  )

  const addLabel = editKind === 'budget' ? 'Edit item RKAS'
    : editKind === 'transaction' ? 'Edit transaksi'
    : editKind === 'disbursement' ? 'Edit pencairan'
    : editKind === 'inventory' ? 'Edit inventaris'
    : page === 'RKAS' ? 'Tambah item RKAS'
    : page === 'Transaksi' ? 'Tambah transaksi'
    : page === 'Pencairan' ? 'Tambah pencairan'
    : page === 'Pengadaan & Inventaris' ? 'Tambah inventaris'
    : page === 'Arsip Digital' ? 'Unggah dokumen'
    : 'Tambah'

  const primaryAction = () => {
    if (page === 'RKAS') { setForm({}); setEditKind(null); setEditId(null); setShow(true) }
    if (page === 'Transaksi') { setForm({ type: 'expense' }); setEditKind(null); setEditId(null); setShow(true) }
    if (page === 'Pencairan') { setForm({ status: 'direncanakan' }); setEditKind(null); setEditId(null); setShow(true) }
    if (page === 'Pengadaan & Inventaris') { setForm({}); setEditKind(null); setEditId(null); setShow(true) }
    if (page === 'Arsip Digital') { setForm({}); setEditKind(null); setEditId(null); setShow(true) }
  }
  const hasPrimaryAction = ['RKAS', 'Transaksi', 'Pencairan', 'Pengadaan & Inventaris', 'Arsip Digital'].includes(page)
  const bottomNav: { name: Page; icon: any }[] = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Transaksi', icon: Receipt },
    { name: 'BKU', icon: Wallet },
    { name: 'Laporan', icon: FileBarChart },
  ]

  const content = () => {
    switch (page) {
      case 'Dashboard': return (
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
              <div><small>Bersih · {todayTx.length} transaksi</small><b>{idr(inToday - outToday)}</b></div>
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
                <div className="mini-row"><span>Total item RKAS</span><b>{budgetsThisYear.length}</b></div>
                <div className="mini-row"><span>Transaksi posted</span><b>{posted.length}</b></div>
                <div className="mini-row"><span>Belum dilaporkan</span><b>{unrealisasi.length}</b></div>
                <div className="mini-row"><span>Dokumen tersimpan</span><b>{data.documents.length}</b></div>
                <div className="mini-row"><span>Barang inventaris</span><b>{data.inventory.length}</b></div>
              </div>
            </section>
          </div>

          <section className="panel animate-in">
            <div className="panel-head">
              <div><h3>Transaksi Terbaru</h3><p>Aktivitas keuangan tahun berjalan</p></div>
              <button className="btn ghost" onClick={() => setPage('Transaksi')}>Lihat semua</button>
            </div>
            <TxTable rows={tx.slice(0, 5)} onEdit={id => startEdit('transaction', id)}
              onDelete={id => removeItem('transaction', id)} onToggleReported={markTxReported}
              canEdit={canEdit} documents={data.documents} />
          </section>

          <div className="notice">
            <AlertTriangle size={18} />
            <span><b>Pengingat kepatuhan:</b> sesuaikan komponen RKAS, format BKU, dan laporan dengan petunjuk teknis serta aplikasi resmi BPOPP Jawa Timur.</span>
          </div>
        </>
      )

      case 'RKAS': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Rencana Kegiatan dan Anggaran Sekolah</h3><p>Master komponen dapat disesuaikan dengan juknis resmi.</p></div>
            <div className="actions">
              {canEdit && (
                <button className="btn primary" onClick={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}>
                  <Plus size={16} /> Tambah item
                </button>
              )}
            </div>
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder="Cari kode, komponen, atau uraian RKAS..." />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {rkasSort.th('code', 'Kode')}{rkasSort.th('component', 'Komponen')}{rkasSort.th('description', 'Uraian')}{rkasSort.th('volume', 'Volume')}
                  {rkasSort.th('unitPrice', 'Harga satuan', 'money rule-left')}{rkasSort.th('pagu', 'Pagu', 'money')}
                  {rkasSort.th('realisasi', 'Realisasi', 'money')}{rkasSort.th('sisa', 'Sisa', 'money')}{rkasSort.th('pct', '%', 'money')}
                  <th>Lapor</th><th style={{ width: 110, textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rkasSort.sorted.map(b => {
                  const total = b.volume * b.unitPrice
                  const used = realizationOf(b.id)
                  const pct = total ? (used / total) * 100 : 0
                  return (
                    <tr key={b.id}>
                      <td>{b.code}</td>
                      <td>{b.component}</td>
                      <td><b>{b.description}</b></td>
                      <td>{b.volume} {b.unit}</td>
                      <td className="money rule-left">{idr(b.unitPrice)}</td>
                      <td className="money"><b>{idr(total)}</b></td>
                      <td className="money">{idr(used)}</td>
                      <td className="money">{idr(total - used)}</td>
                      <td className="money">{Math.round(pct)}%</td>
                      <td>
                        <span className={b.reported ? 'pill green' : 'pill orange'}>{b.reported ? 'Sudah' : 'Belum'}</span>
                        {canEdit && (
                          <button className="icon-btn" title={b.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                            onClick={() => markBudgetReported(b.id, !b.reported)}
                            style={{ color: b.reported ? '#3E6B57' : '#8A5A16' }}>
                            {b.reported ? <Check size={14} /> : <Clipboard size={14} />}
                          </button>
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button className="icon-btn" title="Edit" onClick={() => startEdit('budget', b.id)}><Pencil size={14} /></button>
                        {canEdit && (
                          <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                            onClick={() => removeItem('budget', b.id)}><Trash2 size={14} /></button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {!rkasSort.sorted.length && <Empty text={query ? 'Tidak ada item RKAS yang cocok dengan pencarian.' : 'Belum ada item RKAS untuk tahun ini.'} />}
          </div>
        </section>
      )

      case 'Transaksi': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Daftar Transaksi</h3><p>Transaksi posted masuk BKU; transaksi void tetap tersimpan untuk audit.</p></div>
            <div className="actions">
              {canEdit && (
                <button className="btn primary" onClick={() => { setForm({ type: 'expense' }); setEditKind(null); setEditId(null); setShow(true) }}>
                  <Plus size={16} /> Tambah transaksi
                </button>
              )}
              <button className="btn ghost" onClick={() => exportCsv(
                filteredTx.map(t => ({
                  tanggal: t.date, uraian: t.description, kategori: t.category, jenis: t.type,
                  nominal: t.amount, metode: t.method, vendor: t.vendor || '', bukti: t.receiptNo || '',
                  dilapor: t.reported ? 'ya' : 'tidak',
                })), 'transaksi-' + year)}><Download size={16} /> CSV</button>
              <button className="btn ghost" onClick={() => exportPdf(
                'Laporan Transaksi ' + year,
                ['Tanggal', 'Uraian', 'Kategori', 'Jenis', 'Nominal', 'Status', 'Dilaporkan'],
                filteredTx.map(t => [t.date, t.description, t.category, t.type, idr(t.amount), t.status, t.reported ? 'Sudah' : 'Belum']),
                'transaksi-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
              <button className="btn ghost" onClick={() => exportXlsx(
                'Transaksi ' + year,
                ['Tanggal', 'Uraian', 'Kategori', 'Jenis', 'Nominal', 'Status', 'Dilaporkan'],
                filteredTx.map(t => [t.date, t.description, t.category, t.type, t.amount, t.status, t.reported ? 'Sudah' : 'Belum']),
                'transaksi-' + year)}><Clipboard size={16} /> XLSX</button>
            </div>
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder="Cari uraian, kategori, vendor..." />
          <PeriodFilter from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
          <TxTable rows={filteredTx} onEdit={id => startEdit('transaction', id)}
            onDelete={id => removeItem('transaction', id)} onToggleReported={markTxReported}
            canEdit={canEdit} documents={data.documents} />
        </section>
      )

      case 'BKU': {
        const rows = bkuSort.sorted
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
            <PeriodFilter from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>{bkuSort.th('0', 'Tanggal')}{bkuSort.th('1', 'Uraian')}{bkuSort.th('2', 'Penerimaan', 'money rule-left')}
                    {bkuSort.th('3', 'Pengeluaran', 'money')}{bkuSort.th('4', 'Saldo', 'money')}</tr>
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
              {!posted.length && <Empty text="Belum ada transaksi posted." />}
            </div>
            <div className="balance-box"><span>Saldo akhir</span><b>{idr(current)}</b></div>
          </section>
        )
      }

      case 'Pencairan': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Monitoring Pencairan Dana</h3><p>Catat tahapan dan bukti penerimaan bantuan.</p></div>
            <div className="actions">
              {canEdit && (
                <button className="btn primary" onClick={() => { setForm({ status: 'direncanakan' }); setEditKind(null); setEditId(null); setShow(true) }}>
                  <Plus size={16} /> Tambah pencairan
                </button>
              )}
              <button className="btn ghost" onClick={() => exportPdf(
                'Laporan Pencairan ' + year,
                ['Tahap', 'Komponen RKAS', 'Tgl Pengajuan', 'Tgl Cair', 'Nominal', 'Status'],
                filteredDisb.map(d => [d.stage, d.component || '—', d.appliedDate, d.paidDate || '—', idr(d.amount), d.status]),
                'pencairan-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
              <button className="btn ghost" onClick={() => exportXlsx(
                'Pencairan ' + year,
                ['Tahap', 'Komponen RKAS', 'Tgl Pengajuan', 'Tgl Cair', 'Nominal', 'Status'],
                filteredDisb.map(d => [d.stage, d.component || '—', d.appliedDate, d.paidDate || '—', d.amount, d.status]),
                'pencairan-' + year)}><Clipboard size={16} /> XLSX</button>
            </div>
          </div>
          <PeriodFilter from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
          <SearchBox value={query} onChange={setQuery} placeholder="Cari tahap, komponen, atau catatan pencairan..." />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>{disbSort.th('stage', 'Tahap')}{disbSort.th('component', 'Komponen RKAS')}{disbSort.th('appliedDate', 'Tgl pengajuan')}{disbSort.th('paidDate', 'Tgl cair')}
                  {disbSort.th('amount', 'Nominal', 'money rule-left')}{disbSort.th('status', 'Status')}
                  <th style={{ width: 140, textAlign: 'center' }}>Aksi</th></tr>
              </thead>
              <tbody>
                {disbSort.sorted.map(d => (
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
                            onChange={e => setDisbStatus(d.id, e.target.value)}>
                            {DISB_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                        ) : <span className="pill">{d.status}</span>}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button className="icon-btn" title="Edit" onClick={() => startEdit('disbursement', d.id)}><Pencil size={14} /></button>
                      {canEdit && (
                        <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                          onClick={() => removeItem('disbursement', d.id)}><Trash2 size={14} /></button>
                      )}
                      {changedStages[d.id] && (
                        <button className="icon-btn" title="Tandai sudah dibaca" onClick={() => acknowledgeStage(d)}><Check size={14} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!disbSort.sorted.length && <Empty text={query ? 'Tidak ada pencairan yang cocok dengan pencarian.' : 'Belum ada data pencairan.'} />}
          </div>
        </section>
      )

      case 'Pengadaan & Inventaris': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Inventaris Barang</h3><p>Daftar barang, lokasi, kondisi, dan sumber dana.</p></div>
            <div className="actions">
              {canEdit && (
                <button className="btn primary" onClick={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}>
                  <Plus size={16} /> Tambah barang
                </button>
              )}
            </div>
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder="Cari kode, nama barang, lokasi, atau penanggung jawab..." />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>{invSort.th('code', 'Kode')}{invSort.th('name', 'Nama barang')}{invSort.th('specification', 'Spesifikasi')}{invSort.th('acquiredDate', 'Perolehan')}
                  {invSort.th('value', 'Nilai', 'money rule-left')}{invSort.th('location', 'Lokasi')}{invSort.th('condition', 'Kondisi')}
                  <th style={{ width: 110, textAlign: 'center' }}>Aksi</th></tr>
              </thead>
              <tbody>
                {invSort.sorted.map(x => (
                  <tr key={x.id}>
                    <td>{x.code}</td><td><b>{x.name}</b></td><td>{x.specification}</td>
                    <td>{x.acquiredDate}</td><td className="money rule-left">{idr(x.value)}</td>
                    <td>{x.location}</td><td><span className="pill green">{x.condition}</span></td>
                    <td style={{ textAlign: 'center' }}>
                      <button className="icon-btn" title="Edit" onClick={() => startEdit('inventory', x.id)}><Pencil size={14} /></button>
                      {canEdit && (
                        <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                          onClick={() => removeItem('inventory', x.id)}><Trash2 size={14} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!invSort.sorted.length && <Empty text={query ? 'Tidak ada barang yang cocok dengan pencarian.' : 'Belum ada barang inventaris.'} />}
          </div>
        </section>
      )

      case 'Arsip Digital': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Arsip Digital</h3><p>Demo menyimpan file kecil di browser ini. Produksi menggunakan Firebase Storage.</p></div>
            <div className="actions">
              {canEdit && (
                <button className="btn primary" onClick={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}>
                  <Plus size={16} /> Unggah dokumen
                </button>
              )}
            </div>
          </div>
          <div className="doc-grid">
            {data.documents.map(d => {
              const linked = data.transactions.filter(t => (t.documentIds || []).includes(d.id))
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
                            onClick={() => unlinkDoc(t.id, d.id)}><Link2Off size={11} /></button>
                        )}
                      </span>
                    ))}
                    {canEdit && (
                      <select className="link-select" value="" aria-label={`Hubungkan ${d.name} ke transaksi`}
                        onChange={e => { if (e.target.value) { linkDocToTx(d.id, e.target.value); e.target.value = '' } }}>
                        <option value="">+ Hubungkan ke transaksi…</option>
                        {tx.map(t => <option key={t.id} value={t.id}>{t.description}</option>)}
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
                      aria-label={`Hapus ${d.name}`} onClick={() => removeItem('document', d.id)}><Trash2 size={15} /></button>
                  )}
                </div>
              )
            })}
          </div>
          {!data.documents.length && <Empty text="Belum ada dokumen diarsipkan." />}
        </section>
      )

      case 'Laporan': {
        const realisasiRows = budgetsThisYear.map(b => {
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
                  (settings.reportTitle || 'Laporan Realisasi RKAS') + ' ' + year,
                  ['Kode', 'Komponen', 'Uraian', 'Pagu', 'Realisasi', 'Sisa', '%', 'Lapor'],
                  realisasiRows, 'realisasi-rkas-' + year, pdfMeta)}><FileText size={16} /> PDF</button>
                <button className="btn ghost" onClick={() => exportXlsx(
                  'Realisasi RKAS ' + year,
                  ['Kode', 'Komponen', 'Uraian', 'Pagu', 'Realisasi', 'Sisa', 'Persen', 'Lapor'],
                  realisasiRows, 'realisasi-rkas-' + year)}><Clipboard size={16} /> XLSX</button>
              </div>
            </div>
            <PeriodFilter from={dateFrom} to={dateTo} onFrom={setDateFrom} onTo={setDateTo} />
            <div className="report-grid">
              <div><small>Anggaran RKAS</small><b>{idr(planned)}</b></div>
              <div><small>Penerimaan</small><b>{idr(received)}</b></div>
              <div><small>Pengeluaran</small><b>{idr(spent)}</b></div>
              <div><small>Saldo</small><b>{idr(current)}</b></div>
            </div>

            <h4>Realisasi per komponen</h4>
            {budgetsThisYear.map(b => {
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
                        onClick={() => markBudgetReported(b.id, !b.reported)}
                        style={{ color: b.reported ? '#3E6B57' : '#8A5A16' }}>
                        {b.reported ? <Check size={13} /> : <Clipboard size={13} />}
                      </button>
                    )}
                  </div>
                  <RampMeter pct={pct} label={pct > 100 ? 'Di atas rencana' : 'Realisasi'} />
                </div>
              )
            })}
            {!budgetsThisYear.length && <Empty text="Belum ada item RKAS untuk tahun ini." />}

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
                            <button className="btn tiny-btn" onClick={() => markTxReported(t.id, true)}>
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

      case 'Audit Trail': return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div><h3>Riwayat Aktivitas</h3><p>Catatan perubahan pada perangkat demo ini.</p></div>
            <span className="pill">Append-only UI</span>
          </div>
          <SearchBox value={query} onChange={setQuery} placeholder="Cari pengguna, aksi, entitas, atau detail..." />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>{auditSort.th('at', 'Waktu')}{auditSort.th('actor', 'Pengguna')}{auditSort.th('role', 'Role')}{auditSort.th('action', 'Aksi')}{auditSort.th('entity', 'Entitas')}{auditSort.th('detail', 'Detail')}</tr>
              </thead>
              <tbody>
                {auditSort.sorted.map(a => (
                  <tr key={a.id}>
                    <td>{new Date(a.at).toLocaleString('id-ID')}</td>
                    <td>{a.actor}</td>
                    <td>{roles[a.role as Role] || a.role}</td>
                    <td>{a.action}</td>
                    <td>{a.entity}</td>
                    <td>{a.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!auditSort.sorted.length && <Empty text={query ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas.'} />}
          </div>
        </section>
      )

      default: return (
        <section className="panel animate-in">
          <div className="panel-head">
            <div>
              <h3>Pengaturan Aplikasi</h3>
              <p>Identitas sekolah, tahun anggaran, preferensi, dan cadangan data.</p>
            </div>
            {settings.savedAt && (
              <span className="pill green">Tersimpan {new Date(settings.savedAt).toLocaleDateString('id-ID')}</span>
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
            <div><label>Nama aplikasi</label><input value={draft.appName} onChange={e => setDraftField('appName', e.target.value)} /></div>
            <div><label>Nama sekolah</label><input value={draft.schoolName} onChange={e => setDraftField('schoolName', e.target.value)} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Judul laporan</label>
              <input value={draft.reportTitle} onChange={e => setDraftField('reportTitle', e.target.value)} />
            </div>
          </div>

          <h4 className="settings-heading">Tahun anggaran</h4>
          <div className="settings-grid">
            <div><label>Tahun anggaran aktif</label><input type="number" value={draft.year} onChange={e => setDraftField('year', Number(e.target.value))} /></div>
            <div><label>Saldo awal tahun (Rp)</label><input type="number" value={draft.openingBalance} onChange={e => setDraftField('openingBalance', rupiahInput(e.target.value))} /></div>
          </div>

          <h4 className="settings-heading">Pejabat & tanda tangan laporan</h4>
          <p className="settings-hint">Nama ini muncul di bagian bawah PDF saat Anda mengekspor laporan.</p>
          <div className="settings-grid">
            <div><label>Kepala sekolah</label><input value={draft.headmaster} placeholder="Nama kepala sekolah" onChange={e => setDraftField('headmaster', e.target.value)} /></div>
            <div><label>Bendahara</label><input value={draft.treasurer} placeholder="Nama bendahara" onChange={e => setDraftField('treasurer', e.target.value)} /></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label>Operator / pembuat laporan</label>
              <input value={draft.operatorName} placeholder="Nama petugas" onChange={e => setDraftField('operatorName', e.target.value)} />
            </div>
          </div>

          <h4 className="settings-heading">Preferensi</h4>
          <div className="settings-grid">
            <div>
              <label>Simulasi role</label>
              <select value={draft.role} onChange={e => setDraftField('role', e.target.value as Role)}>
                {Object.entries(roles).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="setting-toggle">
              <label>Kurangi animasi</label>
              <label className="switch-row">
                <input type="checkbox" checked={draft.reduceMotion} onChange={e => setDraftField('reduceMotion', e.target.checked)} />
                <span>Nonaktifkan efek gerak untuk perangkat lambat</span>
              </label>
            </div>
          </div>

          <h4 className="settings-heading">Data & cadangan</h4>
          <p className="settings-hint">Data disimpan di browser perangkat ini. Unduh cadangan secara berkala agar tidak hilang.</p>
          <div className="settings-actions">
            <button className="btn ghost" onClick={backupData}><Download size={15} /> Unduh cadangan JSON</button>
            <label className="btn ghost file-btn">
              <Upload size={15} /> Pulihkan dari cadangan
              <input type="file" accept=".json,application/json" hidden onChange={e => restoreData(e.target.files?.[0])} />
            </label>
          </div>

          <h4 className="settings-heading">Ringkasan data</h4>
          <div className="mini-row"><span>Item RKAS</span><b>{data.budgets.length}</b></div>
          <div className="mini-row"><span>Transaksi</span><b>{data.transactions.length}</b></div>
          <div className="mini-row"><span>Pencairan</span><b>{data.disbursements.length}</b></div>
          <div className="mini-row"><span>Inventaris</span><b>{data.inventory.length}</b></div>
          <div className="mini-row"><span>Dokumen</span><b>{data.documents.length}</b></div>
          <div className="mini-row"><span>Aktivitas tercatat</span><b>{data.audit.length}</b></div>
          <div className="mini-row"><span>Tersimpan terakhir</span><b>{settings.savedAt ? new Date(settings.savedAt).toLocaleString('id-ID') : '—'}</b></div>

          <div className="notice" style={{ marginTop: 18 }}>
            <ShieldCheck size={18} />
            <span><b>Mode {isAuthenticated ? 'login Firebase' : 'DEMO lokal'}.</b>{' '}
              {firebaseConfigured ? 'Konfigurasi Firebase terdeteksi.' : 'Data hanya tersimpan di browser/perangkat ini.'}</span>
          </div>

          <div className="settings-footer">
            <button className="btn ghost" onClick={discardDraft}><RotateCcw size={15} /> Batalkan perubahan</button>
            <button className="btn primary" onClick={saveAllSettings}><Save size={15} /> Simpan Pengaturan</button>
          </div>

          <button className="btn danger" onClick={() => {
            if (confirm('Hapus seluruh data demo di browser ini? Pengaturan tidak ikut terhapus.')) {
              setData(blank); localStorage.removeItem('simbopp-ypm-data-v1')
              setToast('Data demo berhasil dihapus')
            }
          }}><Trash2 size={16} /> Reset data demo</button>
        </section>
      )
    }
  }

  if (!isAuthenticated) return <LoginScreen onLogin={authLogin} settings={settings} />

  return (
    <div className="app-shell">
      {mobile && (
        <button className="drawer-scrim" aria-label="Tutup menu" onClick={() => setMobile(false)} />
      )}
      <aside className={mobile ? 'sidebar mobile-open' : 'sidebar'}>
        <div className="brand">
          <img src="/logo.png" alt="Logo BPOPP YPM" className="brand-logo" />
          <div><b>{settings.appName}</b><small>{settings.schoolName}</small></div>
          <button className="drawer-close icon-btn" aria-label="Tutup menu" onClick={() => setMobile(false)}><X size={18} /></button>
        </div>
        <div className="school-tag"><Building2 size={15} /> Sistem Administrasi BPOPP</div>
        <nav>
          {nav.map(n => (
            <button key={n.name} className={page === n.name ? 'nav-item active' : 'nav-item'}
              onClick={() => { setPage(n.name); setMobile(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
              <n.icon size={18} /><span>{n.name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="demo-label"><span /> {firebaseConfigured ? 'Firebase aktif' : 'DEMO MODE'}</span>
          <small>{settings.appName} · v1.0</small>
          <button className="btn ghost full logout-mobile" onClick={() => {
            if (confirm('Keluar dari aplikasi?')) authLogout()
          }}><LogOut size={16} /> Keluar dari aplikasi</button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" aria-label="Buka menu" onClick={() => setMobile(!mobile)}><Menu /></button>
          <div>
            <h1>{page}</h1>
            <p>{settings.schoolName} · Tahun Anggaran {year}</p>
          </div>
          <div className="top-actions">
            <select className="year-select" aria-label="Tahun anggaran" value={year}
              onChange={e => setYear(Number(e.target.value))}>
              {[year - 1, year, year + 1].sort().map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <div className="user-chip">
              <div className="avatar">{user.slice(0, 1).toUpperCase()}</div>
              <div><b>{user}</b><small>{roles[role]}</small></div>
            </div>
            <button className="icon-btn logout-desktop" title="Keluar" aria-label="Keluar"
              onClick={() => { if (confirm('Keluar dari aplikasi?')) authLogout() }}><LogOut size={17} /></button>
          </div>
        </header>

        <div className="page-content">
          <div className="ledger-rule" />
          {content()}
        </div>
        <footer>{settings.appName} · Sistem administrasi internal · Bukan aplikasi resmi pemerintah</footer>
      </main>

      <nav className="bottom-nav" aria-label="Navigasi utama">
        {bottomNav.map(n => (
          <button key={n.name} className={page === n.name ? 'bottom-item active' : 'bottom-item'}
            onClick={() => { setPage(n.name); setMobile(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>
            <n.icon size={21} /><span>{n.name === 'Pengadaan & Inventaris' ? 'Inventaris' : n.name}</span>
          </button>
        ))}
        <button className="bottom-item" aria-expanded={mobile} onClick={() => setMobile(m => !m)}>
          <Menu size={21} /><span>Lainnya</span>
        </button>
      </nav>

      {hasPrimaryAction && canEdit && !show && !mobile && (
        <button className="mobile-fab" aria-label={addLabel} onClick={primaryAction}><Plus size={25} /></button>
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}

      {show && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) { setShow(false); cancelEdit() } }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={addLabel}>
            <div className="modal-head">
              <h2>{addLabel}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => { setShow(false); cancelEdit() }}>×</button>
            </div>

            {page === 'RKAS' && (
              <>
                <Field label="Kode" value={editKind === 'budget' ? (editItem as BudgetItem).code : (form.code || '')}
                  onChange={v => set('code', v)} />
                <Field label="Komponen" value={editKind === 'budget' ? (editItem as BudgetItem).component : (form.component || '')}
                  onChange={v => set('component', v)} />
                <Field label="Uraian kegiatan/barang"
                  value={editKind === 'budget' ? (editItem as BudgetItem).description : (form.description || '')}
                  onChange={v => set('description', v)} />
                <div className="form-row">
                  <Field label="Volume" type="number"
                    value={editKind === 'budget' ? String((editItem as BudgetItem).volume) : (form.volume || '1')}
                    onChange={v => set('volume', v)} />
                  <Field label="Satuan"
                    value={editKind === 'budget' ? (editItem as BudgetItem).unit : (form.unit || 'unit')}
                    onChange={v => set('unit', v)} />
                </div>
                <Field label="Harga satuan (Rp)" type="number"
                  value={editKind === 'budget' ? String((editItem as BudgetItem).unitPrice) : (form.unitPrice || '')}
                  onChange={v => set('unitPrice', v)} />
                <button className="btn primary full" onClick={editKind === 'budget' ? saveEdit : addBudget}>
                  {editKind === 'budget' ? 'Simpan perubahan' : 'Simpan RKAS'}
                </button>
                {editKind === 'budget' && <button className="btn ghost full" onClick={cancelEdit}>Batal</button>}
              </>
            )}

            {page === 'Transaksi' && (
              <>
                <label>Jenis transaksi</label>
                <select value={editKind === 'transaction' ? (editItem as Transaction).type : (form.type || 'expense')}
                  onChange={e => set('type', e.target.value)}>
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Penerimaan</option>
                </select>
                <Field label="Tanggal" type="date"
                  value={editKind === 'transaction' ? (editItem as Transaction).date : (form.date || today())}
                  onChange={v => set('date', v)} />
                <Field label="Uraian"
                  value={editKind === 'transaction' ? (editItem as Transaction).description : (form.description || '')}
                  onChange={v => set('description', v)} />
                <Field label="Kategori"
                  value={editKind === 'transaction' ? (editItem as Transaction).category : (form.category || '')}
                  onChange={v => set('category', v)} />
                <label>Komponen RKAS (opsional)</label>
                <select value={editKind === 'transaction' ? ((editItem as Transaction).budgetId || '') : (form.budgetId || '')}
                  onChange={e => set('budgetId', e.target.value)}>
                  <option value="">— Tidak terkait komponen —</option>
                  {budgetsThisYear.map(b => <option key={b.id} value={b.id}>{b.code} · {b.description}</option>)}
                </select>
                <Field label="Nominal (Rp)" type="number"
                  value={editKind === 'transaction' ? String((editItem as Transaction).amount) : (form.amount || '')}
                  onChange={v => set('amount', v)} />
                <Field label="Vendor/penerima"
                  value={editKind === 'transaction' ? ((editItem as Transaction).vendor || '') : (form.vendor || '')}
                  onChange={v => set('vendor', v)} />
                <Field label="Metode pembayaran"
                  value={editKind === 'transaction' ? (editItem as Transaction).method : (form.method || 'Transfer')}
                  onChange={v => set('method', v)} />
                <Field label="Nomor bukti"
                  value={editKind === 'transaction' ? ((editItem as Transaction).receiptNo || '') : (form.receiptNo || '')}
                  onChange={v => set('receiptNo', v)} />
                <label>Lampiran dokumen bukti</label>
                <DocPicker documents={data.documents} selected={selectedDocIds} onToggle={toggleFormDoc} />
                <button className="btn primary full" onClick={editKind === 'transaction' ? saveEdit : addTx}>
                  {editKind === 'transaction' ? 'Simpan perubahan' : 'Simpan transaksi'}
                </button>
                {editKind === 'transaction' && <button className="btn ghost full" onClick={cancelEdit}>Batal</button>}
              </>
            )}

            {page === 'Pencairan' && (
              <>
                <Field label="Tahap pencairan"
                  value={editKind === 'disbursement' ? (editItem as Disbursement).stage : (form.stage || '')}
                  onChange={v => set('stage', v)} placeholder="Contoh: Tahap I" />
                <label>Komponen RKAS tujuan dana</label>
                <select value={editKind === 'disbursement' ? ((editItem as Disbursement).budgetId || '') : (form.budgetId || '')}
                  onChange={e => {
                    const id = e.target.value
                    const b = budgetsThisYear.find(x => x.id === id)
                    set('budgetId', id)
                    set('component', b ? b.description : '')
                  }}>
                  <option value="">— Tidak ditentukan —</option>
                  {budgetsThisYear.map(b => (
                    <option key={b.id} value={b.id}>{b.code} · {b.description} · {idr(b.volume * b.unitPrice)}</option>
                  ))}
                </select>
                <Field label="Tanggal pengajuan" type="date"
                  value={editKind === 'disbursement' ? (editItem as Disbursement).appliedDate : (form.appliedDate || today())}
                  onChange={v => set('appliedDate', v)} />
                <Field label="Tanggal pencairan (jika sudah)" type="date"
                  value={editKind === 'disbursement' ? ((editItem as Disbursement).paidDate || '') : (form.paidDate || '')}
                  onChange={v => set('paidDate', v)} />
                <Field label="Nominal (Rp)" type="number"
                  value={editKind === 'disbursement' ? String((editItem as Disbursement).amount) : (form.amount || '')}
                  onChange={v => set('amount', v)} />
                <label>Status</label>
                <select value={editKind === 'disbursement' ? (editItem as Disbursement).status : (form.status || 'direncanakan')}
                  onChange={e => set('status', e.target.value)}>
                  {DISB_STATUSES.map(s => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <Field label="Catatan"
                  value={editKind === 'disbursement' ? ((editItem as Disbursement).note || '') : (form.note || '')}
                  onChange={v => set('note', v)} />
                <button className="btn primary full" onClick={editKind === 'disbursement' ? saveEdit : addDisbursement}>
                  {editKind === 'disbursement' ? 'Simpan perubahan' : 'Simpan pencairan'}
                </button>
                {editKind === 'disbursement' && <button className="btn ghost full" onClick={cancelEdit}>Batal</button>}
              </>
            )}

            {page === 'Pengadaan & Inventaris' && (
              <>
                <Field label="Kode inventaris"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).code : (form.code || '')}
                  onChange={v => set('code', v)} />
                <Field label="Nama barang"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).name : (form.name || '')}
                  onChange={v => set('name', v)} />
                <Field label="Spesifikasi"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).specification : (form.specification || '')}
                  onChange={v => set('specification', v)} />
                <Field label="Tanggal perolehan" type="date"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).acquiredDate : (form.acquiredDate || today())}
                  onChange={v => set('acquiredDate', v)} />
                <Field label="Nilai perolehan (Rp)" type="number"
                  value={editKind === 'inventory' ? String((editItem as InventoryItem).value) : (form.value || '')}
                  onChange={v => set('value', v)} />
                <Field label="Sumber dana"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).source : (form.source || 'BPOPP')}
                  onChange={v => set('source', v)} />
                <Field label="Lokasi"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).location : (form.location || '')}
                  onChange={v => set('location', v)} />
                <Field label="Penanggung jawab"
                  value={editKind === 'inventory' ? (editItem as InventoryItem).person : (form.person || '')}
                  onChange={v => set('person', v)} />
                <button className="btn primary full" onClick={editKind === 'inventory' ? saveEdit : addInventory}>
                  {editKind === 'inventory' ? 'Simpan perubahan' : 'Simpan inventaris'}
                </button>
                {editKind === 'inventory' && <button className="btn ghost full" onClick={cancelEdit}>Batal</button>}
              </>
            )}

            {page === 'Arsip Digital' && (
              <>
                <Field label="Nama dokumen" value={form.name || ''} onChange={v => set('name', v)} />
                <Field label="Kategori" value={form.category || 'Nota/Kuitansi'} onChange={v => set('category', v)} />
                <Field label="Tanggal" type="date" value={form.date || today()} onChange={v => set('date', v)} />
                <label>Hubungkan ke transaksi (opsional)</label>
                <select value={form.relatedId || ''} onChange={e => set('relatedId', e.target.value)}>
                  <option value="">— Tidak ada —</option>
                  {tx.map(t => <option key={t.id} value={t.id}>{t.date} · {t.description}</option>)}
                </select>
                <label>Pilih file (PDF/JPG/PNG, maks 10 MB)</label>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => addDocument(e.target.files?.[0])} />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ==========================================================================
   MODE FOKUS (raise dari FEED-VERTICAL)
   Di HP, transaksi dapat difokuskan satu per satu dengan gulir snap penuh.
   ========================================================================== */

function FocusRail({
  rows, onDelete, onToggleReported, canEdit, documents,
}: {
  rows: Transaction[]
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  canEdit: boolean
  documents: DocumentItem[]
}) {
  if (!rows.length) return null
  return (
    <div className="focus-rail">
      {rows.map(t => {
        const docs = documents.filter(d => (t.documentIds || []).includes(d.id))
        return (
          <article className="focus-card" key={t.id}>
            <div className="focus-card-top">
              <time>{t.date}</time>
              <span className={t.type === 'income' ? 'pill green' : 'pill orange'}>
                {t.type === 'income' ? 'Penerimaan' : 'Pengeluaran'}
              </span>
            </div>
            <b>{t.description}</b>
            <div className="kategori">{t.category}{t.vendor ? ' · ' + t.vendor : ''}</div>
            <span className="nominal">{idr(t.amount)}</span>
            <div className="focus-meta">
              {docs.length > 0 && <span className="doc-badge"><Paperclip size={11} /> {docs.length}</span>}
              <span className={t.reported ? 'pill green' : 'pill orange'}>{t.reported ? 'Sudah dilaporkan' : 'Belum dilaporkan'}</span>
              {canEdit && t.status === 'posted' && (
                <button className="icon-btn tiny" title={t.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                  onClick={() => onToggleReported(t.id, !t.reported)}>
                  {t.reported ? <Check size={12} /> : <Clipboard size={12} />}
                </button>
              )}
            </div>
            {canEdit && t.status === 'posted' && (
              <button className="icon-btn batal" title="Hapus transaksi" aria-label={`Hapus ${t.description}`}
                onClick={() => onDelete(t.id)}><Trash2 size={15} /></button>
            )}
          </article>
        )
      })}
    </div>
  )
}

function TxTable({
  rows, onEdit, onDelete, onToggleReported, canEdit, documents,
}: {
  rows: Transaction[]
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  canEdit: boolean
  documents: DocumentItem[]
}) {
  const [focus, setFocus] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 760)
  const { sorted, th } = useSortable(rows, 'date')
  return (
    <>
      <div className="focus-hint" style={{ display: focus ? 'flex' : 'none' }}>
        <ChevronRight size={13} /> Geser ke samping untuk transaksi berikutnya
      </div>
      <div className={focus ? 'focus-mode' : ''}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {th('date', 'Tanggal')}{th('description', 'Uraian')}{th('category', 'Kategori')}{th('type', 'Jenis')}
                {th('amount', 'Nominal', 'money rule-left')}<th>Bukti</th>{th('status', 'Status')}<th>Lapor</th>
                <th style={{ width: 110, textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(t => {
                const docs = documents.filter(d => (t.documentIds || []).includes(d.id))
                return (
                  <tr key={t.id}>
                    <td>{t.date}</td>
                    <td><b>{t.description}</b><small className="sub-cell">{t.vendor || t.receiptNo || ''}</small></td>
                    <td>{t.category}</td>
                    <td><span className={t.type === 'income' ? 'pill green' : 'pill orange'}>{t.type === 'income' ? 'Penerimaan' : 'Pengeluaran'}</span></td>
                    <td className="money rule-left">{idr(t.amount)}</td>
                    <td>
                      {docs.length > 0
                        ? <span className="doc-badge" title={docs.map(d => d.name).join(', ')}><Paperclip size={11} /> {docs.length}</span>
                        : <span className="muted-dash">—</span>}
                    </td>
                    <td><span className={'pill ' + (t.status === 'posted' ? 'green' : t.status === 'void' ? 'red' : '')}>{t.status}</span></td>
                    <td>
                      {canEdit ? (
                        <button className="icon-btn" title={t.reported ? 'Tandai belum dilaporkan' : 'Tandai sudah dilaporkan'}
                          onClick={() => onToggleReported(t.id, !t.reported)}
                          style={{ color: t.reported ? '#3E6B57' : '#8A5A16' }}>
                          {t.reported ? <Check size={14} /> : <Clipboard size={14} />}
                        </button>
                      ) : <span className="muted-dash">—</span>}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {canEdit && t.status === 'posted' && (
                        <>
                          <button className="icon-btn" title="Edit" onClick={() => onEdit(t.id)}><Pencil size={14} /></button>
                          <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                            onClick={() => onDelete(t.id)}><Trash2 size={14} /></button>
                        </>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty text="Belum ada transaksi." />}
        </div>
        <FocusRail rows={sorted} onDelete={onDelete} onToggleReported={onToggleReported}
          canEdit={canEdit} documents={documents} />
      </div>
      <button className="btn ghost mode-focus-btn" onClick={() => setFocus(f => !f)}>
        <Undo2 size={14} /> {focus ? 'Tampilkan tabel' : 'Mode fokus'}
      </button>
    </>
  )
}

export default App

