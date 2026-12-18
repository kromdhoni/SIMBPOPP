import type { AuditItem, Role } from '../types'
import { roles } from '../lib/constants'
import { SearchBox, Empty, type SortResult } from '../components/ui'

export type AuditTrailPageProps = {
  sort: SortResult<AuditItem>
  query: string; onQuery: (v: string) => void
}

export function AuditTrailPage({ sort, query, onQuery }: AuditTrailPageProps) {
  return (
    <section className="panel animate-in">
      <div className="panel-head">
        <div><h3>Riwayat Aktivitas</h3><p>Catatan perubahan pada perangkat demo ini.</p></div>
        <span className="pill">Append-only UI</span>
      </div>
      <SearchBox value={query} onChange={onQuery} placeholder="Cari pengguna, aksi, entitas, atau detail..." />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{sort.th('at', 'Waktu')}{sort.th('actor', 'Pengguna')}{sort.th('role', 'Role')}{sort.th('action', 'Aksi')}{sort.th('entity', 'Entitas')}{sort.th('detail', 'Detail')}</tr>
          </thead>
          <tbody>
            {sort.sorted.map(a => (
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
        {!sort.sorted.length && <Empty text={query ? 'Tidak ada aktivitas yang cocok.' : 'Belum ada aktivitas.'} />}
      </div>
    </section>
  )
}