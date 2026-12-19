import { useEffect, useMemo, useState } from 'react'
import { LogOut, Plus, Menu, Building2, CheckCircle2, X } from 'lucide-react'
import type { AppData, Transaction, BudgetItem, Disbursement, InventoryItem, DocumentItem, Page, EditKind, Masters, Receipt, ReceiptApprover, CashClosing, CashInspection, BudgetPlan, BudgetPlanItem, Anomaly } from './types'
import { loadData, saveData, log } from './lib/store'
import { idr, today, uid, balance, rupiahInput } from './lib/format'
import { loadSettings, saveSettings, type AppSettings } from './lib/settings'
import { dateInRange, type PdfMeta } from './lib/exports'
import { buildBku } from './lib/ledger'
import { loadSeen, saveSeen } from './lib/seenStages'
import { roles } from './lib/constants'
import { nav, bottomNav } from './components/nav'
import { useSortable, Field } from './components/ui'
import { LoginScreen } from './components/LoginScreen'
import { EntityModal } from './components/EntityModal'
import { DashboardPage } from './pages/DashboardPage'
import { RkasPage } from './pages/RkasPage'
import { TransaksiPage } from './pages/TransaksiPage'
import { KuitansiPage } from './pages/KuitansiPage'
import { RpkBapkPage } from './pages/RpkBapkPage'
import { AnomaliPage } from './pages/AnomaliPage'
import { BkuPage } from './pages/BkuPage'
import { PencairanPage } from './pages/PencairanPage'
import { InventarisPage } from './pages/InventarisPage'
import { ArsipPage } from './pages/ArsipPage'
import { LaporanPage } from './pages/LaporanPage'
import { AuditTrailPage } from './pages/AuditTrailPage'
import { PengaturanPage } from './pages/PengaturanPage'
import { MasterDataPage } from './pages/MasterDataPage'
import { loadMasters, saveMasters } from './lib/masters'
import { migrateBudgetItems, planTotal, canTransition, snapshotSignatories } from './lib/rkas'
import { buildRkasDoc } from './lib/docs/build-rkas'
import { buildKuitansiDoc, type KuitansiApprovers } from './lib/docs/build-kuitansi'
import { buildBkuDoc } from './lib/docs/build-bku'
import { buildRpkDoc } from './lib/docs/build-rpk'
import { buildBapkDoc } from './lib/docs/build-bapk'
import { buildAnomaliDoc } from './lib/docs/build-anomali'
import { renderDocPdf, renderDocXlsx, renderKuitansiDocx } from './lib/docs/render'
import type { Audience } from './lib/docs/types'
import { runValidation, dedupKey, type ValidateCtx } from './lib/validate/finding'
import { firebaseConfigured } from './lib/firebase'
import { useAuth } from './context/AuthContext'

const blank: AppData = {
  openingBalance: 0,
  budgets: [],
  transactions: [],
  disbursements: [],
  inventory: [],
  documents: [],
  audit: [],
  receipts: [],
  receiptCounters: [],
  closings: [],
  inspections: [],
  plans: [],
  planItems: [],
  artifacts: [],
  anomalies: [],
}

function App() {
  const auth = useAuth()
  const isAuthenticated = auth?.isAuthenticated ?? false
  const authUser = auth?.user ?? null
  const authLogin = auth?.login ?? (async () => {})
  const authLogout = auth?.logout ?? (async () => {})

  const [data, setData] = useState<AppData>(loadData)
  const [settings, setSettings] = useState<AppSettings>(loadSettings)
  const [masters, setMasters] = useState<Masters>(loadMasters)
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
  const setYear = (y: number) => {
    const next = { ...settings, year: y }
    setSettings(next); saveSettings(next); setDraft(d => ({ ...d, year: y }))
  }

  useEffect(() => saveData(data), [data])
  useEffect(() => saveMasters(masters), [masters])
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
  const mutateMasters = (next: Masters, action: string, entity: string, detail: string) => {
    setMasters(next)
    setData(d => log(d, user, role, action, entity, detail))
  }

  /* ----- kuitansi (Fase 2): draft → signed → settled; counter SEQ tidak turun ----- */
  const approverSnapshotNow = (): ReceiptApprover[] => {
    const snap: ReceiptApprover[] = []
    const roleLabel: Record<string, string> = { kepala_sekolah: 'Kepala Sekolah', bendahara_bopp: 'Bendahara BPOPP' }
    for (const roleName of ['kepala_sekolah', 'bendahara_bopp']) {
      const candidates = masters.officials.flatMap(o => o.positions.filter(p => p.role === roleName).map(p => ({ o, p })))
      const pickd = candidates.find(c => c.p.verification === 'terverifikasi') || candidates.find(c => c.p.verification === 'menunggu_sk')
      if (pickd) snap.push({ role: roleLabel[roleName], name: pickd.o.names.canonical })
    }
    return snap
  }

  const createReceipt = (receipt: Receipt, linkedTxIds: string[]) => {
    // categoryId: cocokan teks kategori tx pertama dengan kode kanonik master kategori.
    const firstTx = data.transactions.find(t => t.id === linkedTxIds[0])
    const cat = firstTx ? masters.categories.find(c => (firstTx.category || '').includes(c.canonicalCode)) : undefined
    const withCat: Receipt = cat ? { ...receipt, categoryId: cat.id } : receipt
    const y = withCat.numberSegments.year
    const counters = data.receiptCounters.some(c => c.year === y)
      ? data.receiptCounters.map(c => c.year === y ? { ...c, lastSeq: Math.max(c.lastSeq, withCat.numberSegments.seq) } : c)
      : [...data.receiptCounters, { year: y, lastSeq: withCat.numberSegments.seq }]
    const next: AppData = {
      ...data,
      receipts: [withCat, ...data.receipts],
      receiptCounters: counters,
      transactions: data.transactions.map(t => linkedTxIds.includes(t.id) ? { ...t, receiptId: withCat.id } : t),
    }
    mutate(next, 'CREATE', 'receipt', `Kuitansi ${withCat.number} · ${withCat.payerName || '—'} · ${idr(withCat.amount)}`)
  }

  const signReceipt = (id: string) => {
    const r = data.receipts.find(x => x.id === id)
    if (!r) return
    const next: AppData = { ...data, receipts: data.receipts.map(x => x.id === id ? { ...x, status: 'signed', approverSnapshot: approverSnapshotNow() } : x) }
    mutate(next, 'UPDATE', 'receipt', `Kuitansi ${r.number} ditandatangani`)
  }

  const settleReceipt = (id: string, settleDate: string) => {
    const r = data.receipts.find(x => x.id === id)
    if (!r) return
    const next: AppData = { ...data, receipts: data.receipts.map(x => x.id === id ? { ...x, status: 'settled', settleDate } : x) }
    mutate(next, 'UPDATE', 'receipt', `Kuitansi ${r.number} lunas (${settleDate})`)
  }

  /* ----- RPK & BAPK (Fase 3): satu dokumen per bulan; signed read-only di UI ----- */
  const saveClosing = (next: CashClosing, action: 'CREATE' | 'UPDATE' | 'DELETE', detail: string) => {
    const closings = action === 'DELETE'
      ? data.closings.filter(c => c.id !== next.id)
      : action === 'UPDATE'
        ? data.closings.map(c => c.id === next.id ? next : c)
        : [next, ...data.closings]
    mutate({ ...data, closings }, action, 'closing', detail)
  }

  const saveInspection = (next: CashInspection, action: 'CREATE' | 'UPDATE' | 'DELETE', detail: string) => {
    const inspections = action === 'DELETE'
      ? data.inspections.filter(x => x.id !== next.id)
      : action === 'UPDATE'
        ? data.inspections.map(x => x.id === next.id ? next : x)
        : [next, ...data.inspections]
    mutate({ ...data, inspections }, action, 'inspection', detail)
  }

  /* ----- RKAS berversi (Fase 4a): migrasi eksplisit, ID item dipertahankan ----- */
  const migrateToPlans = () => {
    const thisYear = data.budgets.filter(b => b.year === year)
    if (!thisYear.length) return alert('Tidak ada item RKAS tahun ' + year + ' untuk dimigrasi.')
    if (data.plans.length) return alert('RKAS berversi sudah ada — migrasi hanya sekali.')
    if (!confirm('Migrasi ' + thisYear.length + ' item RKAS menjadi plan berversi? ID item dipertahankan agar realisasi tetap tertaut; data lama tidak dihapus.')) return
    const { plan, items } = migrateBudgetItems({ budgets: thisYear, year, streamId: 'main', categories: masters.categories })
    const total = planTotal(items)
    mutate({ ...data, plans: [plan, ...data.plans], planItems: [...items, ...data.planItems] },
      'CREATE', 'budget_plan', `Migrasi RKAS ${year} · ${thisYear.length} item · total ${idr(total)}`)
  }

  const createPlan = (plan: BudgetPlan) => {
    // Guard: satu plan 'awal' per (tahun, stream) — keputusan #4 plan Fase 4a.
    if (plan.versionType === 'awal' && data.plans.some(p => p.year === plan.year && p.streamId === plan.streamId && p.versionType === 'awal')) {
      return alert('RKAS awal untuk stream ini tahun ' + plan.year + ' sudah ada — gunakan versi perubahan atau pilih stream lain.')
    }
    mutate({ ...data, plans: [plan, ...data.plans] }, 'CREATE', 'budget_plan',
      `Plan ${plan.versionType === 'awal' ? 'awal' : 'perubahan'} ${plan.year} · stream ${plan.streamId} · draft`)
  }

  const savePlanItem = (item: BudgetPlanItem, action: 'CREATE' | 'UPDATE', detail: string) => {
    const planItems = action === 'UPDATE'
      ? data.planItems.map(x => x.id === item.id ? item : x)
      : [item, ...data.planItems]
    mutate({ ...data, planItems }, action, 'budget_plan_item', detail)
  }

  const deletePlanItem = (item: BudgetPlanItem) => {
    if (!confirm('Hapus item "' + item.description + '"? Tindakan ini tercatat di Audit Trail.')) return
    mutate({ ...data, planItems: data.planItems.filter(x => x.id !== item.id) },
      'DELETE', 'budget_plan_item', item.description + ' dihapus')
  }

  const addPlanGroup = (group: BudgetPlanItem) => {
    mutate({ ...data, planItems: [group, ...data.planItems] }, 'CREATE', 'budget_plan_group',
      'Kelompok ' + (group.groupLabel || ''))
  }

  const togglePlanItemReported = (item: BudgetPlanItem, reported: boolean) => {
    mutate({ ...data, planItems: data.planItems.map(x => x.id === item.id ? { ...x, reported } : x) },
      'UPDATE', 'budget_plan_item',
      (reported ? 'Tandai sudah dilaporkan: ' : 'Tandai belum dilaporkan: ') + item.description)
  }

  /* ----- generator RKAS (Fase 4b): DocBody → renderer → artifact+audit ----- */
  const generateRkas = async (plan: BudgetPlan, format: 'pdf' | 'xlsx', audience: Audience) => {
    try {
      const items = data.planItems.filter(i => i.planId === plan.id)
      const body = buildRkasDoc(plan, items, masters, audience)
      const label = `RKAS-${plan.versionType}-${plan.year}`
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderDocXlsx(body, label)
      const artifact = {
        id: uid(), docType: 'rkas' as const, format, audience,
        paramsSnapshot: `${plan.versionType} ${plan.year} · stream ${plan.streamId} · ${items.filter(i => i.level === 'item').length} item`,
        generatedAt: new Date().toISOString(), generatedBy: user,
      }
      mutate({ ...data, artifacts: [artifact, ...data.artifacts] }, 'CREATE', 'document_artifact',
        `RKAS ${plan.versionType} ${plan.year} · ${format} · ${audience}`)
    } catch (e) {
      alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e)))
    }
  }

  /* ----- generator kuitansi (Fase 4b): PDF arsip + DOCX draft editable ----- */
  const generateKuitansi = async (receipt: Receipt, format: 'pdf' | 'docx', audience: Audience) => {
    try {
      // Approvers: snapshot dokumen (signed/settled) → peta peran; draft → nama masters saat generate.
      const approvers: KuitansiApprovers = { penyedia: receipt.payerName }
      if (receipt.approverSnapshot?.length) {
        for (const s of receipt.approverSnapshot) {
          if (s.role === 'Kepala Sekolah') approvers.kepala = s.name
          if (s.role === 'Bendahara BPOPP') approvers.bendahara = s.name
        }
      } else {
        const snap = snapshotSignatories(masters.officials)
        approvers.kepala = snap.find(s => s.role === 'Kepala Sekolah')?.name
        approvers.bendahara = snap.find(s => s.role === 'Bendahara BPOPP')?.name
      }
      const body = buildKuitansiDoc(receipt, approvers, audience, masters.school)
      const label = 'Kuitansi-' + receipt.number.replace(/\//g, '-')
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderKuitansiDocx(body, label)
      const artifact = {
        id: uid(), docType: 'kuitansi' as const, format, audience,
        paramsSnapshot: `${receipt.number} · ${receipt.payerName || '—'} · ${idr(receipt.amount)}`,
        generatedAt: new Date().toISOString(), generatedBy: user,
      }
      mutate({ ...data, artifacts: [artifact, ...data.artifacts] }, 'CREATE', 'document_artifact',
        `Kuitansi ${receipt.number} · ${format} · ${audience}`)
    } catch (e) {
      alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e)))
    }
  }

  /* ----- generator BKU/RPK/BAPK (Fase 4b) ----- */
  const recordArtifact = (docType: 'bku' | 'rpk' | 'bapk' | 'anomali', format: 'pdf' | 'xlsx', audience: Audience, paramsSnapshot: string, detail: string) => {
    const artifact = { id: uid(), docType, format, audience, paramsSnapshot, generatedAt: new Date().toISOString(), generatedBy: user }
    mutate({ ...data, artifacts: [artifact, ...data.artifacts] }, 'CREATE', 'document_artifact', detail)
  }

  const generateBku = async (format: 'pdf' | 'xlsx', audience: Audience) => {
    try {
      const body = buildBkuDoc(bkuView, year, masters.school, audience)
      const label = 'BKU-' + year
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderDocXlsx(body, label)
      recordArtifact('bku', format, audience, `BKU ${year} · stream main`, `BKU ${year} · ${format} · ${audience}`)
    } catch (e) { alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e))) }
  }

  const generateRpk = async (c: CashClosing, format: 'pdf' | 'xlsx', audience: Audience) => {
    try {
      const body = buildRpkDoc(c, masters.school, audience)
      const label = 'RPK-' + c.year + '-' + String(c.month).padStart(2, '0')
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderDocXlsx(body, label)
      recordArtifact('rpk', format, audience, `RPK ${c.year}-${c.month} · total ${idr(c.total)}`, `RPK ${c.year}-${String(c.month).padStart(2, '0')} · ${format} · ${audience}`)
    } catch (e) { alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e))) }
  }

  const generateBapk = async (x: CashInspection, format: 'pdf' | 'xlsx', audience: Audience) => {
    try {
      const body = buildBapkDoc(x, masters.school, audience)
      const label = 'BAPK-' + x.year + '-' + String(x.month).padStart(2, '0')
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderDocXlsx(body, label)
      recordArtifact('bapk', format, audience, `BAPK ${x.year}-${x.month} · selisih ${idr(x.difference)}`, `BAPK ${x.year}-${String(x.month).padStart(2, '0')} · ${format} · ${audience}`)
    } catch (e) { alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e))) }
  }

  /* ----- mesin validasi R1–R15 (Fase 5): MENANDAI, tidak memperbaiki data ----- */
  const runPemeriksaan = () => {
    const ctx: ValidateCtx = { data, masters, year, bku: bkuView }
    const findings = runValidation(ctx)
    const byKey = new Map(data.anomalies.map(a => [dedupKey(a), a]))
    const now = new Date().toISOString()
    const next = [...data.anomalies]
    let added = 0, updated = 0
    for (const f of findings) {
      const k = dedupKey(f)
      const existing = byKey.get(k)
      if (existing && (existing.status === 'open' || existing.status === 'reviewed')) {
        const idx = next.findIndex(a => a.id === existing.id)
        if (idx >= 0) next[idx] = { ...existing, detectedAt: now, evidence: f.evidence }
        updated++
      } else if (!existing) {
        next.unshift({ id: uid(), ruleCode: f.ruleCode, severity: f.severity, entityRefs: f.entityRefs, message: f.message, evidence: f.evidence, detectedAt: now, status: 'open', detectedBy: 'system' })
        added++
      }
      // existing reviewed/exempted/fixed → dibiarkan (riwayat tinjauan pengguna)
    }
    mutate({ ...data, anomalies: next }, 'RUN_VALIDATION', 'anomaly', `Periksa Pembukuan · ${findings.length} temuan (${added} baru, ${updated} diperbarui)`)
    setToast(`Periksa Pembukuan: ${findings.length} temuan — ${added} baru, ${updated} diperbarui`)
  }

  const reviewAnomaly = (id: string, status: Anomaly['status'], note?: string) => {
    mutate({ ...data, anomalies: data.anomalies.map(a => a.id === id ? { ...a, status, resolutionNote: note || a.resolutionNote } : a) },
      'UPDATE', 'anomaly', `Anomali ${id.slice(0, 8)} → ${status}`)
  }

  const exportAnomali = async (format: 'pdf' | 'xlsx', audience: Audience) => {
    try {
      const body = buildAnomaliDoc(data.anomalies, masters.school, audience, year)
      const label = 'Daftar-Anomali-' + year
      if (format === 'pdf') await renderDocPdf(body, label)
      else await renderDocXlsx(body, label)
      recordArtifact('anomali', format, audience, `${data.anomalies.length} temuan`, `Daftar anomali ${year} · ${format} · ${audience}`)
    } catch (e) { alert('Gagal membuat dokumen: ' + (e instanceof Error ? e.message : String(e))) }
  }

  const transitionPlan = (plan: BudgetPlan, to: BudgetPlan['status'], detail: string) => {
    if (!canTransition(plan.status, to)) return alert('Transisi ' + plan.status + ' → ' + to + ' tidak valid.')
    const next: BudgetPlan = to === 'approved'
      ? { ...plan, status: to, approvedAt: new Date().toISOString(), signatoriesSnapshot: snapshotSignatories(masters.officials) }
      : { ...plan, status: to }
    mutate({ ...data, plans: data.plans.map(p => p.id === plan.id ? next : p) }, 'UPDATE', 'budget_plan', detail)
  }

  const createPerubahan = (source: BudgetPlan) => {
    const newPlan: BudgetPlan = {
      id: uid(), year: source.year, streamId: source.streamId, format: source.format,
      versionType: 'perubahan', supersedesId: source.id, status: 'draft',
      signatoriesSnapshot: [], semesterLabel: source.semesterLabel,
    }
    // Item disalin dengan ID BARU (parentItemId dipetakan ke id group baru); plan sumber tetap approved.
    const srcItems = data.planItems.filter(i => i.planId === source.id)
    const idMap = new Map<string, string>()
    srcItems.forEach(i => idMap.set(i.id, uid()))
    const newItems: BudgetPlanItem[] = srcItems.map(i => ({
      ...i, id: idMap.get(i.id)!, planId: newPlan.id,
      parentItemId: i.parentItemId ? idMap.get(i.parentItemId) : undefined,
    }))
    mutate({ ...data, plans: [newPlan, ...data.plans], planItems: [...newItems, ...data.planItems] },
      'CREATE', 'budget_plan',
      `Versi perubahan dari ${source.versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'} ${source.year} · ${srcItems.length} item`)
  }

  const deleteReceipt = (id: string, linkedTxIds: string[]) => {
    const r = data.receipts.find(x => x.id === id)
    if (!r) return
    const next: AppData = {
      ...data,
      receipts: data.receipts.filter(x => x.id !== id),
      transactions: data.transactions.map(t => linkedTxIds.includes(t.id) ? { ...t, receiptId: undefined } : t),
    }
    mutate(next, 'DELETE', 'receipt', `Kuitansi ${r.number} dihapus (nomor tidak dipakai ulang)`)
  }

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
    const method = form.method || 'Transfer'
    const streamId = form.streamId || 'main'
    // Akun default ikut metode (Tunai → kas); pilihan user di form menang.
    const defaultAcc = masters.accounts.find(a => a.streamId === streamId && a.type === (method.trim().toLowerCase() === 'tunai' ? 'cash' : 'bank'))
      || masters.accounts.find(a => a.streamId === streamId)
    const periodMonth = form.periodMonth ? Number(form.periodMonth) : undefined
    const item: Transaction = {
      id: uid(), year, date: form.date || today(),
      type: (form.type as any) || 'expense',
      description: form.description,
      category: form.category || 'Operasional',
      budgetId: form.budgetId || undefined,
      amount,
      method,
      vendor: form.vendor,
      receiptNo: form.receiptNo,
      documentIds: selectedDocIds,
      status: 'posted',
      createdAt: new Date().toISOString(),
      createdBy: user,
      streamId,
      accountId: form.accountId || defaultAcc?.id,
      periodMonth: periodMonth !== undefined && Number.isFinite(periodMonth) ? periodMonth : undefined,
    }
    mutate({ ...data, transactions: [item, ...data.transactions] }, 'CREATE', 'transaction', item.description + ' · ' + idr(amount))
    setForm({}); setShow(false)
  }

  /* ----- transfer internal berpasangan (Fase 2): dua leg satu pairId ----- */
  const [transfer, setTransfer] = useState<{ date: string; amount: string; direction: 'bank_to_cash' | 'cash_to_bank'; streamId: string; description: string } | null>(null)
  useEffect(() => {
    if (!transfer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTransfer(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [transfer])

  const addTransfer = () => {
    if (!transfer) return
    const amount = rupiahInput(transfer.amount)
    if (!transfer.description.trim() || amount <= 0) return alert('Uraian dan nominal wajib diisi.')
    const bankAcc = masters.accounts.find(a => a.streamId === transfer.streamId && a.type === 'bank')
    const cashAcc = masters.accounts.find(a => a.streamId === transfer.streamId && a.type === 'cash')
    if (!bankAcc || !cashAcc) return alert('Stream ini belum punya akun bank & kas — lengkapi di Master Data.')
    const pairId = uid()
    const createdAt = new Date().toISOString()
    const base = {
      year, date: transfer.date || today(), description: transfer.description.trim(),
      category: 'Transfer Internal', amount, method: 'Transfer', status: 'posted' as const,
      createdAt, createdBy: user, streamId: transfer.streamId, pairId, transferKind: transfer.direction,
    }
    // bank_to_cash: leg bank = pengeluaran, leg kas = penerimaan (nets nol pada total).
    const legs: Transaction[] = transfer.direction === 'bank_to_cash'
      ? [{ ...base, id: uid(), type: 'expense', accountId: bankAcc.id }, { ...base, id: uid(), type: 'income', accountId: cashAcc.id }]
      : [{ ...base, id: uid(), type: 'expense', accountId: cashAcc.id }, { ...base, id: uid(), type: 'income', accountId: bankAcc.id }]
    const label = transfer.direction === 'bank_to_cash' ? 'Bank → Kas' : 'Kas → Bank'
    const next: AppData = { ...data, transactions: [...legs, ...data.transactions] }
    mutate(next, 'CREATE', 'transaction', `Transfer ${label} ${idr(amount)} — 2 leg (pasangan ${pairId.slice(0, 8)}…)`)
    setTransfer(null)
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
        streamId: pick('streamId', t.streamId || 'main'),
        accountId: pick('accountId', t.accountId),
        periodMonth: form.periodMonth === undefined ? t.periodMonth : (form.periodMonth ? Number(form.periodMonth) : undefined),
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
    let msg = 'Hapus ' + (labels[kind] || 'item') + ' ini? Tindakan ini tercatat di Audit Trail.'
    // Leg transfer: pasangannya TIDAK ikut terhapus (validasi R10 penuh di Fase 5).
    if (kind === 'transaction') {
      const t = data.transactions.find(x => x.id === id)
      if (t?.pairId) msg += '\n\nIni salah satu leg transfer — leg pasangannya tetap tercatat.'
    }
    if (!confirm(msg)) return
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

  /* ----- pengurutan kolom tabel (klik header untuk sort) -----
     Hook sort sengaja TETAP di App (bukan di komponen halaman) agar posisi sort
     bertahan lintas navigasi — hasil { sorted, th } diteruskan sebagai props ke
     halaman. Jangan dipindah ke page (lihat spec refactor: keputusan struktur #1). ----- */
  const rkasSort = useSortable(filteredBudgets, 'code', (b: BudgetItem, k) =>
    k === 'pagu' ? b.volume * b.unitPrice
      : k === 'realisasi' ? realizationOf(b.id)
      : k === 'sisa' ? b.volume * b.unitPrice - realizationOf(b.id)
      : k === 'pct' ? (b.volume * b.unitPrice ? realizationOf(b.id) / (b.volume * b.unitPrice) : 0)
      : (b as any)[k], 1)
  // BKU view otomatis (Fase 2): stream utama 'main'; buildBkuRows lama tetap ada di exports.ts.
  const bkuView = useMemo(() => buildBku({
    txs: tx, accounts: masters.accounts, receipts: data.receipts,
    openingBalance: data.openingBalance, from: dateFrom, to: dateTo, streamId: 'main',
  }), [tx, masters.accounts, data.receipts, data.openingBalance, dateFrom, dateTo])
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

  const content = () => {
    switch (page) {
      case 'Dashboard': return (
        <DashboardPage
          year={year} planned={planned} received={received} spent={spent} current={current}
          t0={t0} todayTxCount={todayTx.length} inToday={inToday} outToday={outToday}
          chart={chart} budgetsThisYearCount={budgetsThisYear.length} postedCount={posted.length}
          unrealisasiCount={unrealisasi.length} documentsCount={data.documents.length}
          inventoryCount={data.inventory.length} recentTx={tx.slice(0, 5)} documents={data.documents}
          canEdit={canEdit} onEditTx={id => startEdit('transaction', id)}
          onDeleteTx={id => removeItem('transaction', id)} onToggleReported={markTxReported}
          onNavigate={setPage}
        />
      )

      case 'RKAS': return (
        <RkasPage
          sort={rkasSort} query={query} onQuery={setQuery} canEdit={canEdit}
          realizationOf={realizationOf} onToggleReported={markBudgetReported}
          onEdit={id => startEdit('budget', id)} onDelete={id => removeItem('budget', id)}
          onAdd={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}
          plans={data.plans} planItems={data.planItems} masters={masters} year={year}
          onMigrate={migrateToPlans}
          onCreatePlan={createPlan} onSavePlanItem={savePlanItem} onDeletePlanItem={deletePlanItem}
          onAddGroup={addPlanGroup} onTogglePlanItemReported={togglePlanItemReported}
          onTransitionPlan={transitionPlan} onCreatePerubahan={createPerubahan}
          onGenerateRkas={generateRkas}
        />
      )

      case 'Transaksi': return (
        <TransaksiPage
          rows={filteredTx} year={year} pdfMeta={pdfMeta}
          query={query} onQuery={setQuery}
          dateFrom={dateFrom} dateTo={dateTo} onDateFrom={setDateFrom} onDateTo={setDateTo}
          canEdit={canEdit} documents={data.documents}
          onEdit={id => startEdit('transaction', id)} onDelete={id => removeItem('transaction', id)}
          onToggleReported={markTxReported}
          onAdd={() => { setForm({ type: 'expense' }); setEditKind(null); setEditId(null); setShow(true) }}
          onTransfer={() => setTransfer({ date: today(), amount: '', direction: 'bank_to_cash', streamId: 'main', description: '' })}
          receiptNumberFor={t => (t.receiptId ? data.receipts.find(r => r.id === t.receiptId)?.number || '' : '')}
        />
      )

      case 'Kuitansi': return (
        <KuitansiPage
          receipts={data.receipts} counters={data.receiptCounters}
          tx={tx} budgets={budgetsThisYear} year={year} canEdit={canEdit}
          schoolCode={masters.school.receiptSchoolCode}
          onCreate={createReceipt} onSign={signReceipt}
          onSettle={settleReceipt} onDelete={deleteReceipt}
          onGenerateKuitansi={generateKuitansi}
        />
      )

      case 'RPK & BAPK': return (
        <RpkBapkPage
          closings={data.closings} inspections={data.inspections}
          tx={tx} accounts={masters.accounts} openingBalance={data.openingBalance}
          masters={masters} year={year} canEdit={canEdit}
          saveClosing={saveClosing} saveInspection={saveInspection}
          onGenerateRpk={generateRpk} onGenerateBapk={generateBapk}
        />
      )

      case 'Anomali': return (
        <AnomaliPage
          anomalies={data.anomalies} year={year} canEdit={canEdit}
          onRun={runPemeriksaan} onReview={reviewAnomaly} onExport={exportAnomali}
        />
      )

      case 'BKU': return (
        <BkuPage
          view={bkuView} year={year}
          dateFrom={dateFrom} dateTo={dateTo} onDateFrom={setDateFrom} onDateTo={setDateTo}
          postedCount={posted.length} onGenerateBku={generateBku}
        />
      )

      case 'Pencairan': return (
        <PencairanPage
          rows={filteredDisb} sort={disbSort} year={year} pdfMeta={pdfMeta}
          query={query} onQuery={setQuery}
          dateFrom={dateFrom} dateTo={dateTo} onDateFrom={setDateFrom} onDateTo={setDateTo}
          canEdit={canEdit} changedStages={changedStages} onAcknowledge={acknowledgeStage}
          onStatusChange={setDisbStatus}
          onEdit={id => startEdit('disbursement', id)} onDelete={id => removeItem('disbursement', id)}
          onAdd={() => { setForm({ status: 'direncanakan' }); setEditKind(null); setEditId(null); setShow(true) }}
        />
      )

      case 'Pengadaan & Inventaris': return (
        <InventarisPage
          sort={invSort} query={query} onQuery={setQuery} canEdit={canEdit}
          onEdit={id => startEdit('inventory', id)} onDelete={id => removeItem('inventory', id)}
          onAdd={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}
        />
      )

      case 'Arsip Digital': return (
        <ArsipPage
          documents={data.documents} txThisYear={tx} allTransactions={data.transactions}
          canEdit={canEdit}
          onUnlink={unlinkDoc} onLink={linkDocToTx}
          onDelete={id => removeItem('document', id)}
          onAdd={() => { setForm({}); setEditKind(null); setEditId(null); setShow(true) }}
        />
      )

      case 'Laporan': return (
        <LaporanPage
          budgets={budgetsThisYear} unrealisasi={unrealisasi} unrepSort={unrepSort}
          planned={planned} received={received} spent={spent} current={current}
          year={year} reportTitle={settings.reportTitle} pdfMeta={pdfMeta}
          dateFrom={dateFrom} dateTo={dateTo} onDateFrom={setDateFrom} onDateTo={setDateTo}
          canEdit={canEdit} realizationOf={realizationOf}
          onToggleBudgetReported={markBudgetReported} onToggleTxReported={markTxReported}
        />
      )

      case 'Audit Trail': return (
        <AuditTrailPage sort={auditSort} query={query} onQuery={setQuery} />
      )

      case 'Master Data': return (
        <MasterDataPage masters={masters} canEdit={canEdit} onMutate={mutateMasters} />
      )

      default: return (
        <PengaturanPage
          draft={draft} onDraftField={setDraftField} isDirty={isDirty}
          onSave={saveAllSettings} onDiscard={discardDraft} onBackup={backupData} onRestore={restoreData}
          counts={{
            budgets: data.budgets.length, transactions: data.transactions.length,
            disbursements: data.disbursements.length, inventory: data.inventory.length,
            documents: data.documents.length, audit: data.audit.length,
          }}
          savedAt={settings.savedAt}
          isAuthenticated={isAuthenticated} firebaseConfigured={firebaseConfigured}
          onResetData={() => {
            if (confirm('Hapus seluruh data demo di browser ini? Pengaturan tidak ikut terhapus.')) {
              setData(blank); localStorage.removeItem('simbopp-ypm-data-v1')
              setToast('Data demo berhasil dihapus')
            }
          }}
        />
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
        <EntityModal
          page={page} title={addLabel}
          editKind={editKind} editItem={editItem}
          form={form} onField={set}
          selectedDocIds={selectedDocIds} onToggleFormDoc={toggleFormDoc}
          budgets={budgetsThisYear} documents={data.documents} tx={tx}
          streams={masters.streams.filter(s => s.status === 'active')} accounts={masters.accounts}
          onSaveEdit={saveEdit} onAddBudget={addBudget} onAddTransaction={addTx}
          onAddDisbursement={addDisbursement} onAddInventory={addInventory}
          onAddDocument={addDocument}
          onCancel={cancelEdit}
          onClose={() => { setShow(false); cancelEdit() }}
        />
      )}

      {transfer && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setTransfer(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Transfer internal">
            <div className="modal-head">
              <h2>Transfer Bank ↔ Kas</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setTransfer(null)}>×</button>
            </div>
            <p className="hint">Transfer internal membuat DUA transaksi berpasangan (leg keluar + leg masuk). Total saldo tidak berubah — hanya komposisi bank/kas.</p>
            <Field label="Tanggal" type="date" value={transfer.date}
              onChange={v => setTransfer(t => t && ({ ...t, date: v }))} />
            <Field label="Nominal (Rp)" type="number" value={transfer.amount}
              onChange={v => setTransfer(t => t && ({ ...t, amount: v }))} />
            <label>Arah</label>
            <select value={transfer.direction}
              onChange={e => setTransfer(t => t && ({ ...t, direction: e.target.value as 'bank_to_cash' | 'cash_to_bank' }))}>
              <option value="bank_to_cash">Bank → Kas (tarik tunai)</option>
              <option value="cash_to_bank">Kas → Bank (setor tunai)</option>
            </select>
            <label>Aliran dana</label>
            <select value={transfer.streamId}
              onChange={e => setTransfer(t => t && ({ ...t, streamId: e.target.value }))}>
              {masters.streams.filter(s => s.status === 'active').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <Field label="Uraian" value={transfer.description}
              onChange={v => setTransfer(t => t && ({ ...t, description: v }))} placeholder="Contoh: Tarik tunai untuk belanja ATK" />
            <button className="btn primary full" onClick={addTransfer}>Simpan transfer (2 leg)</button>
            <button className="btn ghost full" onClick={() => setTransfer(null)}>Batal</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App

