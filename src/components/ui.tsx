import { useMemo, useState } from 'react'
import type { CSSProperties, ReactElement } from 'react'
import { Search, Filter, X, Boxes, AlertTriangle, Paperclip } from 'lucide-react'
import type { DocumentItem } from '../types'

/* ==========================================================================
   KOMPONEN KECIL
   ========================================================================== */

export function Field({
  label, value, onChange, type = 'text', placeholder,
}: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
    </div>
  )
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="empty">
      <Boxes size={28} />
      <b>{text}</b>
    </div>
  )
}

export function PeriodFilter({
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
export function SearchBox({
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
export type SortTh = (key: string, label: string, className?: string, style?: any) => ReactElement

export type SortResult<T> = { sorted: T[]; th: SortTh }

export function useSortable<T>(
  rows: T[],
  defaultKey: string,
  getVal?: (row: T, key: string) => any,
  defaultDir: 1 | -1 = -1,
): SortResult<T> {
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

export function DocPicker({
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

/* ==========================================================================
   RAMP NADA SEBELAS TINGKAT (raise dari ZONE-SHEETS)
   Realisasi di atas plan ditandai arsir silang 90 derajat, bukan warna tambahan.
   ========================================================================== */

export const RAMP_STEPS = 11
export const rampFill = (pct: number) => Math.min(RAMP_STEPS, Math.max(0, Math.round((pct / 100) * RAMP_STEPS)))

export function RampMeter({ pct, label, style }: { pct: number; label?: string; style?: CSSProperties }) {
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