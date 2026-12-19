import type { Masters, OfficialRole } from '../types'
import { idr } from '../lib/format'

/* Label & pill tampilan master data — Fase 1: tampil saja; CRUD menyusul Task 3–4. */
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

export type MasterDataPageProps = { masters: Masters }

export function MasterDataPage({ masters }: MasterDataPageProps) {
  const { school, officials, decrees, expenseCodes, categories, units, months, accounts, streams, reconciliations } = masters
  const streamName = (id: string) => streams.find(s => s.id === id)?.name || id
  return (
    <>
      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Identitas Sekolah</h3><p>Kop dan identitas resmi yang dipakai semua dokumen.</p></div>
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
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Nama</th><th>Varian ejaan</th><th>Jabatan &amp; periode</th><th>NIP</th><th>Catatan</th></tr>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Surat Keputusan</h3><p>SK pemeriksaan kas & pengangkatan bendahara; BAPK memilih SK otomatis per periode tanggal dokumen.</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Jenis</th><th>Nomor</th><th>Tanggal</th><th>Penerbit</th><th>Berlaku</th></tr>
            </thead>
            <tbody>
              {decrees.map(d => (
                <tr key={d.id}>
                  <td>{d.kind === 'pemeriksaan_kas' ? 'Pemeriksaan Kas' : 'Pengangkatan Bendahara'}</td>
                  <td><b>{d.number}</b></td>
                  <td>{d.date || '—'}</td>
                  <td>{d.issuer}</td>
                  <td>{(d.validFrom || d.validTo) ? `${d.validFrom || '?'} – ${d.validTo || '…'}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Kode Belanja</h3><p>Kode belanja baku dari dokumen RKAS.</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Label</th></tr></thead>
            <tbody>
              {expenseCodes.map(c => (
                <tr key={c.id}><td><b>{c.code}</b></td><td>{c.label}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel animate-in">
        <div className="panel-head">
          <div><h3>Kategori Kegiatan</h3><p>Kategori kanonik + alias antar-dokumen (1.4 ≡ 1.7).</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Kode</th><th>Label kanonik</th><th>Alias</th></tr></thead>
            <tbody>
              {categories.map(c => (
                <tr key={c.id}><td><b>{c.canonicalCode}</b></td><td>{c.label}</td><td>{c.aliases.join(', ') || '—'}</td></tr>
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
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nama aliran</th><th>Pagu</th><th>Format RKAS</th><th>Status</th><th>Tgl cair</th><th>Ref SP2D</th></tr></thead>
            <tbody>
              {streams.map(s => (
                <tr key={s.id}>
                  <td><b>{s.name}</b></td>
                  <td className="money rule-left">{idr(s.totalAmount)}</td>
                  <td>{s.rkasFormat === 'official' ? 'Resmi (1.5/1.6)' : 'TW (1.1/1.3/1.4/1.5)'}</td>
                  <td><span className={s.status === 'active' ? 'pill green' : 'pill orange'}>{s.status === 'active' ? 'Aktif' : 'Belum direkonsiliasi'}</span></td>
                  <td>{s.receivedDate || '—'}</td>
                  <td><small>{s.disbursementRef || '—'}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h4>Rekonsiliasi</h4>
        {reconciliations.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Aliran</th><th>Pertanyaan</th><th>Kesimpulan</th><th>Catatan</th></tr></thead>
              <tbody>
                {reconciliations.map(r => (
                  <tr key={r.id}>
                    <td>{streamName(r.streamId)}</td>
                    <td>{r.question}</td>
                    <td><span className={RECON_PILL[r.conclusion]}>{RECON_LABEL[r.conclusion]}</span></td>
                    <td><small>{r.resolutionNote || '—'}</small></td>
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
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Aliran</th><th>Tipe</th><th>Nama akun</th><th>Saldo awal</th></tr></thead>
            <tbody>
              {accounts.map(a => (
                <tr key={a.id}>
                  <td>{streamName(a.streamId)}</td>
                  <td>{a.type === 'bank' ? 'Bank' : 'Kas'}</td>
                  <td><b>{a.name}</b>{a.reference ? <small> · {a.reference}</small> : null}</td>
                  <td className="money rule-left">{idr(a.openingBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {streams.some(s => s.status === 'unreconciled' && !accounts.some(a => a.streamId === s.id)) && (
          <p className="hint">Aliran yang belum direkonsiliasi belum memiliki akun — menunggu hasil rekonsiliasi.</p>
        )}
      </section>
    </>
  )
}