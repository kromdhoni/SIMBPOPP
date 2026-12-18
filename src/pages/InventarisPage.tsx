import { Plus, Pencil, Trash2 } from 'lucide-react'
import type { InventoryItem } from '../types'
import { idr } from '../lib/format'
import { SearchBox, Empty, type SortResult } from '../components/ui'

export type InventarisPageProps = {
  sort: SortResult<InventoryItem>
  query: string; onQuery: (v: string) => void
  canEdit: boolean
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onAdd: () => void
}

export function InventarisPage({
  sort, query, onQuery, canEdit, onEdit, onDelete, onAdd,
}: InventarisPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Inventaris Barang</h3><p>Daftar barang, lokasi, kondisi, dan sumber dana.</p></div>
        <div className="actions">
          {canEdit && (
            <button className="btn primary" onClick={onAdd}>
              <Plus size={16} /> Tambah barang
            </button>
          )}
        </div>
      </div>
      <SearchBox value={query} onChange={onQuery} placeholder="Cari kode, nama barang, lokasi, atau penanggung jawab..." />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{sort.th('code', 'Kode')}{sort.th('name', 'Nama barang')}{sort.th('specification', 'Spesifikasi')}{sort.th('acquiredDate', 'Perolehan')}
              {sort.th('value', 'Nilai', 'money rule-left')}{sort.th('location', 'Lokasi')}{sort.th('condition', 'Kondisi')}
              <th style={{ width: 110, textAlign: 'center' }}>Aksi</th></tr>
          </thead>
          <tbody>
            {sort.sorted.map(x => (
              <tr key={x.id}>
                <td>{x.code}</td><td><b>{x.name}</b></td><td>{x.specification}</td>
                <td>{x.acquiredDate}</td><td className="money rule-left">{idr(x.value)}</td>
                <td>{x.location}</td><td><span className="pill green">{x.condition}</span></td>
                <td style={{ textAlign: 'center' }}>
                  <button className="icon-btn" title="Edit" onClick={() => onEdit(x.id)}><Pencil size={14} /></button>
                  {canEdit && (
                    <button className="icon-btn" title="Hapus" style={{ color: '#A33A2B' }}
                      onClick={() => onDelete(x.id)}><Trash2 size={14} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sort.sorted.length && <Empty text={query ? 'Tidak ada barang yang cocok dengan pencarian.' : 'Belum ada barang inventaris.'} />}
      </div>
    </section>
  )
}