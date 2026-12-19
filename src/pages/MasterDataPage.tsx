import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { Masters, OfficialRole, VerificationStatus, Official, Decree, ExpenseCode, ActivityCategory, Account, FundingStream, Reconciliation } from '../types'
import { idr, uid, rupiahInput } from '../lib/format'
import { Field } from '../components/ui'

/* Label & pill tampilan master data. */
const ROLE_LABEL: Record<OfficialRole, string> = {
  kepala_sekolah: 'Kepala Sekolah',
  bendahara_bopp: 'Bendahara BPOPP',
  bendahara_pengeluaran_pembantu: 'Bendahara Pengeluaran Pembantu',
  pemeriksa: 'Pemeriksa Kas',
  kepala_cabang: 'Kepala Cabang Dinas',
  operator: 'Operator',
}

const VERIF_LABEL = { terverifikasi: 'Terverifikasi', menunggu_sk: 'Menunggu SK', historis: 'Historis' } as const
const VERIF_PILL = { terverifikasi: 'pill green', menunggu_sk: 'pill orange', historis: 'pill' } as const
const RECON_LABEL = { pending: 'Menunggu', separate_fund: 'Dana terpisah', planning_ceiling: 'Pagu perencanaan', old_error: 'Kesalahan pencatatan' } as const
const RECON_PILL = { pending: 'pill orange', separate_fund: 'pill green', planning_ceiling: 'pill', old_error: 'pill red' } as const

/* ---- spesifikasi form per seksi (sumber tunggal modal editor) ---- */
type FieldType = 'text' | 'number' | 'date' | 'select' | 'comma'
type FieldSpec = { key: string; label: string; type: FieldType; options?: { value: string; label: string }[]; optional?: boolean }
type SectionKey = 'school' | 'decree' | 'code' | 'category' | 'account' | 'stream' | 'recon'

const SCHOOL_SPECS: FieldSpec[] = [
  { key: 'schoolCode', label: 'Kode sekolah', type: 'text' },
  { key: 'receiptSchoolCode', label: 'Segmen nomor kuitansi', type: 'text' },
  { key: 'schoolName', label: 'Nama sekolah', type: 'text' },
  { key: 'authority', label: 'Induk', type: 'text' },
  { key: 'office', label: 'Unit kerja', type: 'text' },
  { key: 'city', label: 'Kota', type: 'text' },
]

const SPECS: Record<Exclude<SectionKey, 'school'>, FieldSpec[]> = {
  decree: [
    { key: 'kind', label: 'Jenis', type: 'select', options: [{ value: 'pemeriksaan_kas', label: 'Pemeriksaan Kas' }, { value: 'pengangkatan_bendahara', label: 'Pengangkatan Bendahara' }] },
    { key: 'number', label: 'Nomor SK', type: 'text' },
    { key: 'date', label: 'Tanggal SK', type: 'date', optional: true },
    { key: 'issuer', label: 'Penerbit', type: 'text' },
    { key: 'validFrom', label: 'Berlaku dari', type: 'date', optional: true },
    { key: 'validTo', label: 'Berlaku sampai', type: 'date', optional: true },
  ],
  code: [
    { key: 'code', label: 'Kode', type: 'text' },
    { key: 'label', label: 'Label', type: 'text' },
  ],
  category: [
    { key: 'canonicalCode', label: 'Kode kanonik', type: 'text' },
    { key: 'label', label: 'Label', type: 'text' },
    { key: 'aliases', label: 'Alias (pisahkan dengan koma)', type: 'comma', optional: true },
  ],
  account: [
    { key: 'streamId', label: 'Aliran dana', type: 'select' },
    { key: 'type', label: 'Tipe', type: 'select', options: [{ value: 'bank', label: 'Bank' }, { value: 'cash', label: 'Kas' }] },
    { key: 'name', label: 'Nama akun', type: 'text' },
    { key: 'reference', label: 'Referensi', type: 'text', optional: true },
    { key: 'openingBalance', label: 'Saldo awal (Rp)', type: 'number' },
  ],
  stream: [
    { key: 'name', label: 'Nama aliran', type: 'text' },
    { key: 'totalAmount', label: 'Pagu (Rp)', type: 'number' },
    { key: 'receivedDate', label: 'Tanggal cair', type: 'date', optional: true },
    { key: 'disbursementRef', label: 'Ref SP2D', type: 'text', optional: true },
    { key: 'rkasFormat', label: 'Format RKAS', type: 'select', options: [{ value: 'official', label: 'Resmi (1.5/1.6)' }, { value: 'tw', label: 'TW (1.1/1.3/1.4/1.5)' }] },
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'active', label: 'Aktif' }, { value: 'unreconciled', label: 'Belum direkonsiliasi' }] },
  ],
  recon: [
    { key: 'conclusion', label: 'Kesimpulan', type: 'select', options: [{ value: 'pending', label: 'Menunggu' }, { value: 'separate_fund', label: 'Dana terpisah' }, { value: 'planning_ceiling', label: 'Pagu perencanaan' }, { value: 'old_error', label: 'Kesalahan pencatatan' }] },
    { key: 'resolutionNote', label: 'Catatan penyelesaian', type: 'text', optional: true },
  ],
}

type Editing = { section: SectionKey; id?: string; values: Record<string, string>; title: string }

/* Editor posisi berulang — form pejabat terpisah dari modal spesifikasi generik. */
type PosRow = { role: OfficialRole; validFrom: string; validTo: string; verification: VerificationStatus }
type PosEditing = { id?: string; canonical: string; variants: string; nip: string; note: string; positions: PosRow[] }

export type MasterDataPageProps = {
  masters: Masters
  canEdit: boolean
  onMutate: (next: Masters, action: 'CREATE' | 'UPDATE' | 'DELETE', entity: string, detail: string) => void
}

export function MasterDataPage({ masters, canEdit, onMutate }: MasterDataPageProps) {
  const { school, officials, decrees, expenseCodes, categories, units, months, accounts, streams, reconciliations } = masters
  const [editing, setEditing] = useState<Editing | null>(null)
  const [posEdit, setPosEdit] = useState<PosEditing | null>(null)
  const streamName = (id: string) => streams.find(s => s.id === id)?.name || id

  /* Escape menutup modal editor — sama seperti EntityModal. */
  useEffect(() => {
    if (!editing && !posEdit) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setEditing(null); setPosEdit(null) } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, posEdit])

  /* ---- Editor pejabat (Task 4): posisi berulang + varian nama ---- */
  const openPosEdit = (id?: string) => {
    const o = id ? officials.find(x => x.id === id) : undefined
    setPosEdit(o
      ? {
          id: o.id, canonical: o.names.canonical, variants: o.names.variants.join(', '),
          nip: o.nip || '', note: o.note || '',
          positions: o.positions.map(p => ({ role: p.role, validFrom: p.validFrom || '', validTo: p.validTo || '', verification: p.verification })),
        }
      : { canonical: '', variants: '', nip: '', note: '', positions: [{ role: 'bendahara_bopp', validFrom: '', validTo: '', verification: 'menunggu_sk' }] })
  }

  const savePosEdit = () => {
    if (!posEdit) return
    const canonical = posEdit.canonical.trim()
    if (!canonical) return alert('Nama kanonik wajib diisi.')
    if (!posEdit.positions.length) return alert('Minimal satu jabatan.')
    const variants = posEdit.variants.split(',').map(s => s.trim()).filter(Boolean)
    const positions = posEdit.positions
      .filter(p => p.role)
      .map(p => ({
        role: p.role,
        validFrom: p.validFrom || undefined,
        validTo: p.validTo || undefined,
        verification: p.verification,
      }))
    const item: Official = {
      id: posEdit.id || uid(),
      names: { canonical, variants },
      positions,
      nip: posEdit.nip.trim() || undefined,
      note: posEdit.note.trim() || undefined,
    }
    const next: Masters = {
      ...masters,
      officials: posEdit.id ? masters.officials.map(o => o.id === posEdit.id ? item : o) : [...masters.officials, item],
    }
    onMutate(next, posEdit.id ? 'UPDATE' : 'CREATE', 'official', canonical + (posEdit.id ? ' diperbarui' : ' ditambahkan'))
    setPosEdit(null)
  }

  const removeOfficial = (id: string, name: string) => {
    if (!confirm('Hapus pejabat ' + name + '? Tindakan ini tercatat di Audit Trail.')) return
    onMutate({ ...masters, officials: masters.officials.filter(o => o.id !== id) }, 'DELETE', 'official', name + ' dihapus')
  }

  const specsFor = (section: SectionKey): FieldSpec[] => {
    const base = section === 'school' ? SCHOOL_SPECS : SPECS[section]
    return base.map(f => f.key === 'streamId'
      ? { ...f, type: 'select' as const, options: streams.map(s => ({ value: s.id, label: s.name })) }
      : f)
  }

  const openEdit = (section: SectionKey, id?: string) => {
    let values: Record<string, string> = {}
    let title = ''
    if (section === 'school') {
      values = { ...school }
      title = 'Ubah Identitas Sekolah'
    } else if (section === 'decree') {
      const d = id ? decrees.find(x => x.id === id) : undefined
      values = d
        ? { kind: d.kind, number: d.number, date: d.date || '', issuer: d.issuer, validFrom: d.validFrom || '', validTo: d.validTo || '' }
        : { kind: 'pemeriksaan_kas', number: '', date: '', issuer: '', validFrom: '', validTo: '' }
      title = d ? `Edit SK — ${d.number}` : 'Tambah SK'
    } else if (section === 'code') {
      const c = id ? expenseCodes.find(x => x.id === id) : undefined
      values = c ? { code: c.code, label: c.label } : { code: '', label: '' }
      title = c ? `Edit kode — ${c.code}` : 'Tambah kode belanja'
    } else if (section === 'category') {
      const c = id ? categories.find(x => x.id === id) : undefined
      values = c
        ? { canonicalCode: c.canonicalCode, label: c.label, aliases: c.aliases.join(', ') }
        : { canonicalCode: '', label: '', aliases: '' }
      title = c ? `Edit kategori — ${c.canonicalCode}` : 'Tambah kategori'
    } else if (section === 'account') {
      const a = id ? accounts.find(x => x.id === id) : undefined
      values = a
        ? { streamId: a.streamId, type: a.type, name: a.name, reference: a.reference || '', openingBalance: String(a.openingBalance) }
        : { streamId: streams[0]?.id || '', type: 'bank', name: '', reference: '', openingBalance: '0' }
      title = a ? `Edit akun — ${a.name}` : 'Tambah akun'
    } else if (section === 'stream') {
      const s = id ? streams.find(x => x.id === id) : undefined
      values = s
        ? { name: s.name, totalAmount: String(s.totalAmount), receivedDate: s.receivedDate || '', disbursementRef: s.disbursementRef || '', rkasFormat: s.rkasFormat, status: s.status }
        : { name: '', totalAmount: '0', receivedDate: '', disbursementRef: '', rkasFormat: 'official', status: 'active' }
      title = s ? `Edit aliran — ${s.name}` : 'Tambah aliran dana'
    } else if (section === 'recon') {
      const r = id ? reconciliations.find(x => x.id === id) : undefined
      if (!r) return
      values = { conclusion: r.conclusion, resolutionNote: r.resolutionNote || '' }
      title = 'Selesaikan rekonsiliasi'
    }
    setEditing({ section, id, values, title })
  }

  const saveEditing = () => {
    if (!editing) return
    const { section, id, values } = editing
    const v = (k: string) => (values[k] || '').trim()
    for (const f of specsFor(section)) {
      if (!f.optional && !v(f.key)) return alert(`${f.label} wajib diisi.`)
    }
    const next: Masters = { ...masters }
    let entity: string = section
    let action: 'CREATE' | 'UPDATE' = id ? 'UPDATE' : 'CREATE'
    let detail = ''
    if (section === 'school') {
      next.school = { schoolCode: v('schoolCode'), receiptSchoolCode: v('receiptSchoolCode'), schoolName: v('schoolName'), authority: v('authority'), office: v('office'), city: v('city') }
      entity = 'school'; action = 'UPDATE'; detail = 'Identitas sekolah diperbarui'
    } else if (section === 'decree') {
      const item: Decree = { id: id || uid(), kind: v('kind') as Decree['kind'], number: v('number'), date: v('date') || undefined, issuer: v('issuer'), validFrom: v('validFrom') || undefined, validTo: v('validTo') || undefined }
      next.decrees = id ? masters.decrees.map(d => d.id === id ? item : d) : [item, ...masters.decrees]
      entity = 'decree'; detail = `SK ${item.number} ${id ? 'diperbarui' : 'ditambahkan'}`
    } else if (section === 'code') {
      const item: ExpenseCode = { id: id || uid(), code: v('code'), label: v('label') }
      next.expenseCodes = id ? masters.expenseCodes.map(c => c.id === id ? item : c) : [item, ...masters.expenseCodes]
      entity = 'expenseCode'; detail = `Kode ${item.code} ${id ? 'diperbarui' : 'ditambahkan'}`
    } else if (section === 'category') {
      const existing = masters.categories.find(c => c.id === id)
      const item: ActivityCategory = { id: id || uid(), canonicalCode: v('canonicalCode'), label: v('label'), aliases: v('aliases') ? v('aliases').split(',').map(s => s.trim()).filter(Boolean) : [], formatMapping: existing?.formatMapping || {} }
      next.categories = id ? masters.categories.map(c => c.id === id ? item : c) : [item, ...masters.categories]
      entity = 'category'; detail = `Kategori ${item.canonicalCode} ${id ? 'diperbarui' : 'ditambahkan'}`
    } else if (section === 'account') {
      const item: Account = { id: id || uid(), streamId: v('streamId'), type: v('type') as Account['type'], name: v('name'), reference: v('reference') || undefined, openingBalance: rupiahInput(v('openingBalance')) }
      next.accounts = id ? masters.accounts.map(a => a.id === id ? item : a) : [item, ...masters.accounts]
      entity = 'account'; detail = `Akun ${item.name} ${id ? 'diperbarui' : 'ditambahkan'}`
    } else if (section === 'stream') {
      const item: FundingStream = { id: id || uid(), name: v('name'), totalAmount: rupiahInput(v('totalAmount')), receivedDate: v('receivedDate') || undefined, disbursementRef: v('disbursementRef') || undefined, rkasFormat: v('rkasFormat') as FundingStream['rkasFormat'], status: v('status') as FundingStream['status'] }
      next.streams = id ? masters.streams.map(s => s.id === id ? item : s) : [item, ...masters.streams]
      entity = 'stream'; detail = `Aliran ${item.name} ${id ? 'diperbarui' : 'ditambahkan'}`
    } else if (section === 'recon') {
      next.reconciliations = masters.reconciliations.map(r => r.id === id ? { ...r, conclusion: v('conclusion') as Reconciliation['conclusion'], resolutionNote: v('resolutionNote') || undefined } : r)
      entity = 'reconciliation'; action = 'UPDATE'; detail = `Rekonsiliasi → ${v('conclusion')}`
    }
    onMutate(next, action, entity, detail)
    setEditing(null)
  }

  const removeEntity = (section: SectionKey, id: string, name: string) => {
    if (!confirm('Hapus ' + name + '? Tindakan ini tercatat di Audit Trail.')) return
    if (section === 'stream' && (masters.accounts.some(a => a.streamId === id) || masters.reconciliations.some(r => r.streamId === id))) {
      return alert('Stream masih dipakai akun/rekonsiliasi — tidak bisa dihapus.')
    }
    const next: Masters = { ...masters }
    if (section === 'decree') next.decrees = masters.decrees.filter(d => d.id !== id)
    if (section === 'code') next.expenseCodes = masters.expenseCodes.filter(c => c.id !== id)
    if (section === 'category') next.categories = masters.categories.filter(c => c.id !== id)
    if (section === 'account') next.accounts = masters.accounts.filter(a => a.id !== id)
    if (section === 'stream') next.streams = masters.streams.filter(s => s.id !== id)
    onMutate(next, 'DELETE', section, name + ' dihapus')
  }

  const aksiTh = <th style={{ width: 90, textAlign: 'center' }}>Aksi</th>
  const tombol = (section: SectionKey, id: string, name: string, withDelete: boolean) => (
    <td style={{ textAlign: 'center' }}>
      <button className="icon-btn" title="Edit" onClick={() => openEdit(section, id)}><Pencil size={14} /></button>
      {withDelete && (
        <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
          onClick={() => removeEntity(section, id, name)}><Trash2 size={14} /></button>
      )}
    </td>
  )

  return (
    <>
      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Identitas Sekolah</h3><p>Kop dan identitas resmi yang dipakai semua dokumen.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn ghost" onClick={() => openEdit('school')}><Pencil size={15} /> Ubah</button>
            </div>
          )}
        </div>
        <div className="mini-row"><span>Kode sekolah</span><b>{school.schoolCode}</b></div>
        <div className="mini-row"><span>Segmen nomor kuitansi</span><b>{school.receiptSchoolCode}</b></div>
        <div className="mini-row"><span>Nama sekolah</span><b>{school.schoolName}</b></div>
        <div className="mini-row"><span>Induk</span><b>{school.authority}</b></div>
        <div className="mini-row"><span>Unit kerja</span><b>{school.office}</b></div>
        <div className="mini-row"><span>Kota</span><b>{school.city}</b></div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Pejabat & Penand tangan</h3><p>Nama kanonik + varian ejaan; jabatan memiliki periode dan status verifikasi SK. Dokumen terbit memakai snapshot saat pembuatan.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openPosEdit()}><Plus size={16} /> Tambah pejabat</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nama</th><th>Varian ejaan</th><th>Jabatan &amp; periode</th><th>NIP</th><th>Catatan</th>{canEdit && aksiTh}</tr>
            </thead>
            <tbody>
              {officials.map(o => (
                <tr key={o.id}>
                  <td><b>{o.names.canonical}</b></td>
                  <td>{o.names.variants.join(', ') || '—'}</td>
                  <td>
                    {o.positions.map((p, i) => (
                      <div key={i} style={{ marginBottom: 3 }}>
                        <span className={VERIF_PILL[p.verification]}>{VERIF_LABEL[p.verification]}</span>
                        {' '}{ROLE_LABEL[p.role]}
                        {(p.validFrom || p.validTo) && <small> · {p.validFrom || '?'} – {p.validTo || '…'}</small>}
                      </div>
                    ))}
                  </td>
                  <td>{o.nip || '—'}</td>
                  <td><small>{o.note || '—'}</small></td>
                  {canEdit && (
                    <td style={{ textAlign: 'center' }}>
                      <button className="icon-btn" title="Edit" onClick={() => openPosEdit(o.id)}><Pencil size={14} /></button>
                      <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                        onClick={() => removeOfficial(o.id, o.names.canonical)}><Trash2 size={14} /></button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Surat Keputusan</h3><p>SK pemeriksaan kas & pengangkatan bendahara; BAPK memilih SK otomatis per periode tanggal dokumen.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openEdit('decree')}><Plus size={16} /> Tambah SK</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Jenis</th><th>Nomor</th><th>Tanggal</th><th>Penerbit</th><th>Berlaku</th>{canEdit && aksiTh}</tr>
            </thead>
            <tbody>
              {decrees.map(d => (
                <tr key={d.id}>
                  <td>{d.kind === 'pemeriksaan_kas' ? 'Pemeriksaan Kas' : 'Pengangkatan Bendahara'}</td>
                  <td><b>{d.number}</b></td>
                  <td>{d.date || '—'}</td>
                  <td>{d.issuer}</td>
                  <td>{(d.validFrom || d.validTo) ? `${d.validFrom || '?'} – ${d.validTo || '…'}` : '—'}</td>
                  {canEdit && tombol('decree', d.id, 'SK ' + d.number, true)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Kode Belanja</h3><p>Kode belanja baku dari dokumen RKAS.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openEdit('code')}><Plus size={16} /> Tambah kode</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Label</th>{canEdit && aksiTh}</tr></thead>
            <tbody>
              {expenseCodes.map(c => (
                <tr key={c.id}>
                  <td><b>{c.code}</b></td><td>{c.label}</td>
                  {canEdit && tombol('code', c.id, 'Kode ' + c.code, true)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Kategori Kegiatan</h3><p>Kategori kanonik + alias antar-dokumen (1.4 ≡ 1.7).</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openEdit('category')}><Plus size={16} /> Tambah kategori</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Label kanonik</th><th>Alias</th>{canEdit && aksiTh}</tr></thead>
            <tbody>
              {categories.map(c => (
                <tr key={c.id}>
                  <td><b>{c.canonicalCode}</b></td><td>{c.label}</td><td>{c.aliases.join(', ') || '—'}</td>
                  {canEdit && tombol('category', c.id, 'Kategori ' + c.canonicalCode, true)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Satuan &amp; Bulan</h3><p>Alias varian ejaan dokumen. Tampil dulu — CRUD menyusul Fase 5 bersama mesin anomali.</p></div>
        </div>
        <div className="grid-two">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Satuan (kanonik)</th><th>Alias</th></tr></thead>
              <tbody>
                {units.map(u => (<tr key={u.id}><td><b>{u.canonical}</b></td><td>{u.aliases.join(', ') || '—'}</td></tr>))}
              </tbody>
            </table>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Bulan</th><th>Alias</th></tr></thead>
              <tbody>
                {months.map(m => (<tr key={m.id}><td><b>{m.canonical}</b></td><td>{m.aliases.join(', ') || '—'}</td></tr>))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Aliran Dana &amp; Rekonsiliasi</h3><p>Dua aliran terpisah — saldo TIDAK digabungkan; jejak Rp52.137.588 bukan pencairan tanpa bukti (keputusan user 2026-12-18).</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openEdit('stream')}><Plus size={16} /> Tambah aliran</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama aliran</th><th>Pagu</th><th>Format RKAS</th><th>Status</th><th>Tgl cair</th><th>Ref SP2D</th>{canEdit && aksiTh}</tr></thead>
            <tbody>
              {streams.map(s => (
                <tr key={s.id}>
                  <td><b>{s.name}</b></td>
                  <td className="money rule-left">{idr(s.totalAmount)}</td>
                  <td>{s.rkasFormat === 'official' ? 'Resmi (1.5/1.6)' : 'TW (1.1/1.3/1.4/1.5)'}</td>
                  <td><span className={s.status === 'active' ? 'pill green' : 'pill orange'}>{s.status === 'active' ? 'Aktif' : 'Belum direkonsiliasi'}</span></td>
                  <td>{s.receivedDate || '—'}</td>
                  <td><small>{s.disbursementRef || '—'}</small></td>
                  {canEdit && tombol('stream', s.id, 'Aliran ' + s.name, true)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h4>Rekonsiliasi</h4>
        {reconciliations.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Aliran</th><th>Pertanyaan</th><th>Kesimpulan</th><th>Catatan</th>{canEdit && aksiTh}</tr></thead>
              <tbody>
                {reconciliations.map(r => (
                  <tr key={r.id}>
                    <td>{streamName(r.streamId)}</td>
                    <td>{r.question}</td>
                    <td><span className={RECON_PILL[r.conclusion]}>{RECON_LABEL[r.conclusion]}</span></td>
                    <td><small>{r.resolutionNote || '—'}</small></td>
                    {canEdit && tombol('recon', r.id, 'Rekonsiliasi', false)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="hint">Belum ada butir rekonsiliasi.</p>}
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Akun Dana</h3><p>Akun bank & kas per aliran dana.</p></div>
          {canEdit && (
            <div className="actions">
              <button className="btn primary" onClick={() => openEdit('account')}><Plus size={16} /> Tambah akun</button>
            </div>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Aliran</th><th>Tipe</th><th>Nama akun</th><th>Saldo awal</th>{canEdit && aksiTh}</tr></thead>
            <tbody>
              {accounts.map(a => (
                <tr key={a.id}>
                  <td>{streamName(a.streamId)}</td>
                  <td>{a.type === 'bank' ? 'Bank' : 'Kas'}</td>
                  <td><b>{a.name}</b>{a.reference ? <small> · {a.reference}</small> : null}</td>
                  <td className="money rule-left">{idr(a.openingBalance)}</td>
                  {canEdit && tombol('account', a.id, 'Akun ' + a.name, true)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {streams.some(s => s.status === 'unreconciled' && !accounts.some(a => a.streamId === s.id)) && (
          <p className="hint">Aliran yang belum direkonsiliasi belum memiliki akun — menunggu hasil rekonsiliasi.</p>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setEditing(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={editing.title}>
            <div className="modal-head">
              <h2>{editing.title}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setEditing(null)}>×</button>
            </div>
            {specsFor(editing.section).map(f => (
              <div key={f.key}>
                {f.type === 'select' ? (
                  <>
                    <label>{f.label}</label>
                    <select value={editing.values[f.key] || ''}
                      onChange={e => setEditing(ed => ed && ({ ...ed, values: { ...ed.values, [f.key]: e.target.value } }))}>
                      <option value="">— pilih —</option>
                      {f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </>
                ) : (
                  <Field label={f.label + (f.optional ? ' (opsional)' : '')}
                    type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                    value={editing.values[f.key] || ''}
                    onChange={val => setEditing(ed => ed && ({ ...ed, values: { ...ed.values, [f.key]: val } }))} />
                )}
              </div>
            ))}
            <button className="btn primary full" onClick={saveEditing}>Simpan</button>
            <button className="btn ghost full" onClick={() => setEditing(null)}>Batal</button>
          </div>
        </div>
      )}

      {posEdit && (
        <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setPosEdit(null) }}>
          <div className="modal" role="dialog" aria-modal="true" aria-label={posEdit.id ? 'Edit pejabat' : 'Tambah pejabat'}>
            <div className="modal-head">
              <h2>{posEdit.id ? 'Edit pejabat' : 'Tambah pejabat'}</h2>
              <button className="icon-btn" aria-label="Tutup" onClick={() => setPosEdit(null)}>×</button>
            </div>
            <Field label="Nama kanonik" value={posEdit.canonical}
              onChange={val => setPosEdit(pe => pe && ({ ...pe, canonical: val }))} />
            <Field label="Varian ejaan (pisahkan dengan koma)" value={posEdit.variants}
              onChange={val => setPosEdit(pe => pe && ({ ...pe, variants: val }))} />
            <div className="field">
              <label>Jabatan &amp; periode</label>
              {posEdit.positions.map((p, i) => (
                <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8, padding: 8, border: '1px solid var(--rule)', borderRadius: 8 }}>
                  <select value={p.role}
                    onChange={e => setPosEdit(pe => pe && ({ ...pe, positions: pe.positions.map((row, j) => j === i ? { ...row, role: e.target.value as OfficialRole } : row) }))}>
                    {(Object.keys(ROLE_LABEL) as OfficialRole[]).map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </select>
                  <select value={p.verification}
                    onChange={e => setPosEdit(pe => pe && ({ ...pe, positions: pe.positions.map((row, j) => j === i ? { ...row, verification: e.target.value as VerificationStatus } : row) }))}>
                    {(Object.keys(VERIF_LABEL) as VerificationStatus[]).map(v => <option key={v} value={v}>{VERIF_LABEL[v]}</option>)}
                  </select>
                  <input type="date" aria-label="Berlaku dari" value={p.validFrom}
                    onChange={e => setPosEdit(pe => pe && ({ ...pe, positions: pe.positions.map((row, j) => j === i ? { ...row, validFrom: e.target.value } : row) }))} />
                  <input type="date" aria-label="Berlaku sampai" value={p.validTo}
                    onChange={e => setPosEdit(pe => pe && ({ ...pe, positions: pe.positions.map((row, j) => j === i ? { ...row, validTo: e.target.value } : row) }))} />
                  {posEdit.positions.length > 1 && (
                    <button type="button" className="btn ghost" style={{ gridColumn: '1 / -1', color: '#A33A2B' }}
                      onClick={() => setPosEdit(pe => pe && ({ ...pe, positions: pe.positions.filter((_, j) => j !== i) }))}>
                      Hapus baris
                    </button>
                  )}
                </div>
              ))}
              <button type="button" className="btn ghost" onClick={() => setPosEdit(pe => pe && ({ ...pe, positions: [...pe.positions, { role: 'operator', validFrom: '', validTo: '', verification: 'menunggu_sk' }] }))}>
                <Plus size={14} /> Tambah posisi
              </button>
            </div>
            <Field label="NIP (opsional)" value={posEdit.nip}
              onChange={val => setPosEdit(pe => pe && ({ ...pe, nip: val }))} />
            <div className="field">
              <label>Catatan (opsional)</label>
              <textarea rows={2} value={posEdit.note}
                onChange={e => setPosEdit(pe => pe && ({ ...pe, note: e.target.value }))} />
            </div>
            <button className="btn primary full" onClick={savePosEdit}>Simpan</button>
            <button className="btn ghost full" onClick={() => setPosEdit(null)}>Batal</button>
          </div>
        </div>
      )}
    </>
  )
}