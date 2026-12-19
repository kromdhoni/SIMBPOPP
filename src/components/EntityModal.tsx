import { useEffect } from 'react'
import type { Page, EditKind, BudgetItem, Transaction, Disbursement, InventoryItem, DocumentItem, FundingStream, Account } from '../types'
import { idr, today } from '../lib/format'
import { DISB_STATUSES } from '../lib/constants'
import { Field, DocPicker } from './ui'

const MONTH_OPTIONS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export type EntityModalProps = {
  page: Page
  title: string
  editKind: EditKind | null
  editItem: BudgetItem | Transaction | Disbursement | InventoryItem | null
  form: Record<string, string>
  onField: (k: string, v: string) => void
  selectedDocIds: string[]
  onToggleFormDoc: (id: string) => void
  budgets: BudgetItem[]
  documents: DocumentItem[]
  tx: Transaction[]
  streams: FundingStream[]
  accounts: Account[]
  onSaveEdit: () => void
  onAddBudget: () => void
  onAddTransaction: () => void
  onAddDisbursement: () => void
  onAddInventory: () => void
  onAddDocument: (file?: File) => void
  onCancel: () => void
  onClose: () => void
}

export function EntityModal({
  page, title, editKind, editItem, form, onField, selectedDocIds, onToggleFormDoc,
  budgets, documents, tx, streams, accounts, onSaveEdit, onAddBudget, onAddTransaction, onAddDisbursement,
  onAddInventory, onAddDocument, onCancel, onClose,
}: EntityModalProps) {
  // Escape menutup modal — sama seperti tombol × dan klik backdrop (a11y).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Tutup" onClick={onClose}>×</button>
        </div>

        {page === 'RKAS' && (
          <>
            <Field label="Kode" value={editKind === 'budget' ? (editItem as BudgetItem).code : (form.code || '')}
              onChange={v => onField('code', v)} />
            <Field label="Komponen" value={editKind === 'budget' ? (editItem as BudgetItem).component : (form.component || '')}
              onChange={v => onField('component', v)} />
            <Field label="Uraian kegiatan/barang"
              value={editKind === 'budget' ? (editItem as BudgetItem).description : (form.description || '')}
              onChange={v => onField('description', v)} />
            <div className="form-row">
              <Field label="Volume" type="number"
                value={editKind === 'budget' ? String((editItem as BudgetItem).volume) : (form.volume || '1')}
                onChange={v => onField('volume', v)} />
              <Field label="Satuan"
                value={editKind === 'budget' ? (editItem as BudgetItem).unit : (form.unit || 'unit')}
                onChange={v => onField('unit', v)} />
            </div>
            <Field label="Harga satuan (Rp)" type="number"
              value={editKind === 'budget' ? String((editItem as BudgetItem).unitPrice) : (form.unitPrice || '')}
              onChange={v => onField('unitPrice', v)} />
            <button className="btn primary full" onClick={editKind === 'budget' ? onSaveEdit : onAddBudget}>
              {editKind === 'budget' ? 'Simpan perubahan' : 'Simpan RKAS'}
            </button>
            {editKind === 'budget' && <button className="btn ghost full" onClick={onCancel}>Batal</button>}
          </>
        )}

        {page === 'Transaksi' && (
          <>
            <label>Jenis transaksi</label>
            <select value={editKind === 'transaction' ? (editItem as Transaction).type : (form.type || 'expense')}
              onChange={e => onField('type', e.target.value)}>
              <option value="expense">Pengeluaran</option>
              <option value="income">Penerimaan</option>
            </select>
            <Field label="Tanggal" type="date"
              value={editKind === 'transaction' ? (editItem as Transaction).date : (form.date || today())}
              onChange={v => onField('date', v)} />
            <Field label="Uraian"
              value={editKind === 'transaction' ? (editItem as Transaction).description : (form.description || '')}
              onChange={v => onField('description', v)} />
            <Field label="Kategori"
              value={editKind === 'transaction' ? (editItem as Transaction).category : (form.category || '')}
              onChange={v => onField('category', v)} />
            <label>Komponen RKAS (opsional)</label>
            <select value={editKind === 'transaction' ? ((editItem as Transaction).budgetId || '') : (form.budgetId || '')}
              onChange={e => onField('budgetId', e.target.value)}>
              <option value="">— Tidak terkait komponen —</option>
              {budgets.map(b => <option key={b.id} value={b.id}>{b.code} · {b.description}</option>)}
            </select>
            <Field label="Nominal (Rp)" type="number"
              value={editKind === 'transaction' ? String((editItem as Transaction).amount) : (form.amount || '')}
              onChange={v => onField('amount', v)} />
            <Field label="Vendor/penerima"
              value={editKind === 'transaction' ? ((editItem as Transaction).vendor || '') : (form.vendor || '')}
              onChange={v => onField('vendor', v)} />
            <Field label="Metode pembayaran"
              value={editKind === 'transaction' ? (editItem as Transaction).method : (form.method || 'Transfer')}
              onChange={v => onField('method', v)} />
            <label>Aliran dana</label>
            <select value={editKind === 'transaction' ? ((editItem as Transaction).streamId || 'main') : (form.streamId || 'main')}
              onChange={e => { onField('streamId', e.target.value); onField('accountId', '') }}>
              {streams.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <label>Akun (bank/kas)</label>
            <select value={editKind === 'transaction' ? ((editItem as Transaction).accountId || '') : (form.accountId || '')}
              onChange={e => onField('accountId', e.target.value)}>
              <option value="">— Otomatis (sesuai metode) —</option>
              {accounts
                .filter(a => a.streamId === (editKind === 'transaction' ? ((editItem as Transaction).streamId || 'main') : (form.streamId || 'main')))
                .map(a => <option key={a.id} value={a.id}>{a.type === 'bank' ? 'Bank' : 'Kas'} · {a.name}</option>)}
            </select>
            <label>Bulan pembayaran (honorarium, opsional)</label>
            <select value={editKind === 'transaction' ? String((editItem as Transaction).periodMonth || '') : (form.periodMonth || '')}
              onChange={e => onField('periodMonth', e.target.value)}>
              <option value="">— Tidak terkait periode honor —</option>
              {MONTH_OPTIONS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
            </select>
            <Field label="Nomor bukti"
              value={editKind === 'transaction' ? ((editItem as Transaction).receiptNo || '') : (form.receiptNo || '')}
              onChange={v => onField('receiptNo', v)} />
            <label>Lampiran dokumen bukti</label>
            <DocPicker documents={documents} selected={selectedDocIds} onToggle={onToggleFormDoc} />
            <button className="btn primary full" onClick={editKind === 'transaction' ? onSaveEdit : onAddTransaction}>
              {editKind === 'transaction' ? 'Simpan perubahan' : 'Simpan transaksi'}
            </button>
            {editKind === 'transaction' && <button className="btn ghost full" onClick={onCancel}>Batal</button>}
          </>
        )}

        {page === 'Pencairan' && (
          <>
            <Field label="Tahap pencairan"
              value={editKind === 'disbursement' ? (editItem as Disbursement).stage : (form.stage || '')}
              onChange={v => onField('stage', v)} placeholder="Contoh: Tahap I" />
            <label>Komponen RKAS tujuan dana</label>
            <select value={editKind === 'disbursement' ? ((editItem as Disbursement).budgetId || '') : (form.budgetId || '')}
              onChange={e => {
                const id = e.target.value
                const b = budgets.find(x => x.id === id)
                onField('budgetId', id)
                onField('component', b ? b.description : '')
              }}>
              <option value="">— Tidak ditentukan —</option>
              {budgets.map(b => (
                <option key={b.id} value={b.id}>{b.code} · {b.description} · {idr(b.volume * b.unitPrice)}</option>
              ))}
            </select>
            <Field label="Tanggal pengajuan" type="date"
              value={editKind === 'disbursement' ? (editItem as Disbursement).appliedDate : (form.appliedDate || today())}
              onChange={v => onField('appliedDate', v)} />
            <Field label="Tanggal pencairan (jika sudah)" type="date"
              value={editKind === 'disbursement' ? ((editItem as Disbursement).paidDate || '') : (form.paidDate || '')}
              onChange={v => onField('paidDate', v)} />
            <Field label="Nominal (Rp)" type="number"
              value={editKind === 'disbursement' ? String((editItem as Disbursement).amount) : (form.amount || '')}
              onChange={v => onField('amount', v)} />
            <label>Status</label>
            <select value={editKind === 'disbursement' ? (editItem as Disbursement).status : (form.status || 'direncanakan')}
              onChange={e => onField('status', e.target.value)}>
              {DISB_STATUSES.map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <Field label="Catatan"
              value={editKind === 'disbursement' ? ((editItem as Disbursement).note || '') : (form.note || '')}
              onChange={v => onField('note', v)} />
            <button className="btn primary full" onClick={editKind === 'disbursement' ? onSaveEdit : onAddDisbursement}>
              {editKind === 'disbursement' ? 'Simpan perubahan' : 'Simpan pencairan'}
            </button>
            {editKind === 'disbursement' && <button className="btn ghost full" onClick={onCancel}>Batal</button>}
          </>
        )}

        {page === 'Pengadaan & Inventaris' && (
          <>
            <Field label="Kode inventaris"
              value={editKind === 'inventory' ? (editItem as InventoryItem).code : (form.code || '')}
              onChange={v => onField('code', v)} />
            <Field label="Nama barang"
              value={editKind === 'inventory' ? (editItem as InventoryItem).name : (form.name || '')}
              onChange={v => onField('name', v)} />
            <Field label="Spesifikasi"
              value={editKind === 'inventory' ? (editItem as InventoryItem).specification : (form.specification || '')}
              onChange={v => onField('specification', v)} />
            <Field label="Tanggal perolehan" type="date"
              value={editKind === 'inventory' ? (editItem as InventoryItem).acquiredDate : (form.acquiredDate || today())}
              onChange={v => onField('acquiredDate', v)} />
            <Field label="Nilai perolehan (Rp)" type="number"
              value={editKind === 'inventory' ? String((editItem as InventoryItem).value) : (form.value || '')}
              onChange={v => onField('value', v)} />
            <Field label="Sumber dana"
              value={editKind === 'inventory' ? (editItem as InventoryItem).source : (form.source || 'BPOPP')}
              onChange={v => onField('source', v)} />
            <Field label="Lokasi"
              value={editKind === 'inventory' ? (editItem as InventoryItem).location : (form.location || '')}
              onChange={v => onField('location', v)} />
            <Field label="Penanggung jawab"
              value={editKind === 'inventory' ? (editItem as InventoryItem).person : (form.person || '')}
              onChange={v => onField('person', v)} />
            <button className="btn primary full" onClick={editKind === 'inventory' ? onSaveEdit : onAddInventory}>
              {editKind === 'inventory' ? 'Simpan perubahan' : 'Simpan inventaris'}
            </button>
            {editKind === 'inventory' && <button className="btn ghost full" onClick={onCancel}>Batal</button>}
          </>
        )}

        {page === 'Arsip Digital' && (
          <>
            <Field label="Nama dokumen" value={form.name || ''} onChange={v => onField('name', v)} />
            <Field label="Kategori" value={form.category || 'Nota/Kuitansi'} onChange={v => onField('category', v)} />
            <Field label="Tanggal" type="date" value={form.date || today()} onChange={v => onField('date', v)} />
            <label>Hubungkan ke transaksi (opsional)</label>
            <select value={form.relatedId || ''} onChange={e => onField('relatedId', e.target.value)}>
              <option value="">— Tidak ada —</option>
              {tx.map(t => <option key={t.id} value={t.id}>{t.date} · {t.description}</option>)}
            </select>
            <label>Pilih file (PDF/JPG/PNG, maks 10 MB)</label>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => onAddDocument(e.target.files?.[0])} />
          </>
        )}
      </div>
    </div>
  )
}