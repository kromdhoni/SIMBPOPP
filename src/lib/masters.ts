import type { Masters, Official, Decree, ExpenseCode, ActivityCategory, UnitMaster, MonthMaster, Account, FundingStream, Reconciliation } from '../types'
import { uid } from './format'

export const MASTERS_KEY = 'simbopp-ypm-masters-v1'

/* ==========================================================================
   SEED MASTER DATA — keputusan user terdokumentasi 2026-12-18/19
   (design doc bagian 10). Nilai di bawah adalah pilihan baku sekolah;
   jangan diubah diam-diam — ubah lewat UI Master Data + audit trail.
   ========================================================================== */

const officials: Official[] = [
  {
    id: uid(),
    names: { canonical: 'H. Maskuri, S.Ag', variants: [] },
    positions: [
      { role: 'kepala_sekolah', verification: 'menunggu_sk' },
      { role: 'pemeriksa', verification: 'terverifikasi' },
    ],
    note: 'Kepala sekolah aktif terbaru (keputusan user 2026-12-18) — menunggu verifikasi SK; pemeriksa per SK Dinas 400.3/3336/101.01/2026.',
  },
  {
    id: uid(),
    names: { canonical: 'Alfira Tri Emalia, S.Sos', variants: [] },
    positions: [{ role: 'bendahara_bopp', verification: 'menunggu_sk' }],
    note: 'Bendahara BPOPP aktif terbaru (keputusan user 2026-12-18); nama tidak muncul di dokumen 2026 — menunggu verifikasi SK.',
  },
  {
    id: uid(),
    names: { canonical: 'Nur Said, S.Pd', variants: [] },
    positions: [{ role: 'kepala_sekolah', verification: 'historis' }],
    note: 'Penand tangan RKAS 2026 (20 Jan) & BKU (15 Des 2026) — historis.',
  },
  {
    id: uid(),
    names: { canonical: 'Elok Mutoharoh', variants: ['ELOK MUTOHATOH', 'Elok Mutohatoh'] },
    positions: [
      { role: 'bendahara_bopp', verification: 'historis' },
      { role: 'bendahara_pengeluaran_pembantu', verification: 'historis' },
    ],
    note: 'Bendahara di BKU/RPK/BAPK 2026 — historis.',
  },
  {
    id: uid(),
    names: { canonical: 'Riza Ari Wahyuni, S.Pd', variants: [] },
    positions: [{ role: 'bendahara_bopp', verification: 'historis' }],
    note: 'Template kuitansi lama — JANGAN dipakai otomatis sampai ada bukti jabatan sah.',
  },
  {
    id: uid(),
    names: { canonical: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', variants: [] },
    positions: [{ role: 'kepala_cabang', verification: 'terverifikasi' }],
    nip: '197003161994121004',
    note: 'Kepala Cabang Dinas WILKAB Jombang — pengesahan RKAS.',
  },
]

const decrees: Decree[] = [
  { id: uid(), kind: 'pemeriksaan_kas', number: '400.3/3336/101.01/2026', date: '2026-06-15', issuer: 'Kepala Dinas Pendidikan Provinsi Jawa Timur' },
  { id: uid(), kind: 'pengangkatan_bendahara', number: '4604/104/12/37/SK/VII/2025', issuer: 'Kepala SMK YPM 14 SUMOBITO', validFrom: '2026-01-01', validTo: '2026-06-30' },
  { id: uid(), kind: 'pengangkatan_bendahara', number: '4786/104/12/37/SK/VII/2026', issuer: 'Kepala SMK YPM 14 SUMOBITO', validFrom: '2026-07-01', validTo: '2026-12-31' },
]

const expenseCodes: ExpenseCode[] = [
  { id: uid(), code: '5.2.1.0.4.0.1', label: 'Belanja Pegawai' },
  { id: uid(), code: '5.2.2.2.7.0.1', label: 'Belanja Barang dan Jasa' },
  { id: uid(), code: '5.2.3.2.8.0.1', label: 'Belanja Modal Peralatan Mesin' },
  { id: uid(), code: '5.2.3.2.8.0.2', label: 'Belanja Modal Aset Tetap Lainnya' },
]

const categories: ActivityCategory[] = [
  { id: uid(), canonicalCode: '1.1', label: 'Kegiatan Pembelajaran dan Ekstrakurikuler', aliases: ['1.1 Kegiatan Pembelajaran & ekskul'], formatMapping: {} },
  { id: uid(), canonicalCode: '1.3', label: 'Kegiatan Evaluasi Pembelajaran', aliases: [], formatMapping: {} },
  { id: uid(), canonicalCode: '1.4', label: 'Penyediaan Alat/Bahan/Media Pembelajaran', aliases: ['1.7', '1.7 Bahan/Alat/Media Pembelajaran'], formatMapping: {} },
  { id: uid(), canonicalCode: '1.5', label: 'Pengadaan, Pemeliharaan, Perawatan, Sarana Prasarana dan Lingkungan Sekolah', aliases: [], formatMapping: {} },
  { id: uid(), canonicalCode: '1.6', label: 'Jasa Tenaga Pendidikan GTT/PTT', aliases: [], formatMapping: {} },
]

const units: UnitMaster[] = [
  { id: uid(), canonical: 'Buah', aliases: ['BUAH/BUAH', 'buah'] },
  { id: uid(), canonical: 'Set', aliases: ['SET/SET', 'set'] },
  { id: uid(), canonical: 'Kotak', aliases: ['kotak'] },
  { id: uid(), canonical: 'Rim', aliases: ['rim', 'RIM'] },
  { id: uid(), canonical: 'Lembar', aliases: ['lembar', 'lbr'] },
  { id: uid(), canonical: 'Meter', aliases: ['meter'] },
  { id: uid(), canonical: 'Botol', aliases: ['botol'] },
  { id: uid(), canonical: 'Tabung', aliases: ['tabung'] },
  { id: uid(), canonical: 'Orang', aliases: ['orang'] },
  { id: uid(), canonical: 'Jam', aliases: ['jam'] },
  { id: uid(), canonical: 'Bulan', aliases: ['bulan'] },
  { id: uid(), canonical: 'Lusin', aliases: ['LUSIN', 'lusin'] },
  { id: uid(), canonical: 'Pack', aliases: ['PACK', 'pack', 'pak'] },
  { id: uid(), canonical: 'Doz', aliases: ['DOZ', 'doz'] },
  { id: uid(), canonical: 'Box', aliases: ['box'] },
  { id: uid(), canonical: 'Ekssemplar', aliases: ['eksemplar'] },
  { id: uid(), canonical: 'Jam/Guru', aliases: ['GURU/JAM', 'JAM/JAM', 'jam/guru'] },
  { id: uid(), canonical: 'Guru', aliases: ['GURU/GURU', 'guru'] },
  { id: uid(), canonical: 'Orang/Hari', aliases: ['orang/hari'] },
  { id: uid(), canonical: 'Slop', aliases: ['slop'] },
]

const months: MonthMaster[] = [
  { id: uid(), month: 1, canonical: 'Januari', aliases: [] },
  { id: uid(), month: 2, canonical: 'Februari', aliases: ['PEBRUARI', 'pebruari'] },
  { id: uid(), month: 3, canonical: 'Maret', aliases: [] },
  { id: uid(), month: 4, canonical: 'April', aliases: [] },
  { id: uid(), month: 5, canonical: 'Mei', aliases: [] },
  { id: uid(), month: 6, canonical: 'Juni', aliases: [] },
  { id: uid(), month: 7, canonical: 'Juli', aliases: [] },
  { id: uid(), month: 8, canonical: 'Agustus', aliases: [] },
  { id: uid(), month: 9, canonical: 'September', aliases: [] },
  { id: uid(), month: 10, canonical: 'Oktober', aliases: [] },
  { id: uid(), month: 11, canonical: 'November', aliases: ['NOPEMBER', 'Nopember', 'nop'] },
  { id: uid(), month: 12, canonical: 'Desember', aliases: [] },
]

/* Dua aliran dana — keputusan user 2026-12-18 (design doc bagian 10.1):
   TIDAK digabungkan; legacy-52jt bukan pencairan (tanpa bukti cair). */
const streams: FundingStream[] = [
  { id: 'main', name: 'BPOPP Tahap 1', totalAmount: 236732832, receivedDate: '2026-05-26', disbursementRef: '35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026', rkasFormat: 'official', status: 'active' },
  { id: 'legacy-52jt', name: 'Jejak RPK/BAPK (belum direkonsiliasi)', totalAmount: 52137588, rkasFormat: 'tw', status: 'unreconciled' },
]

const accounts: Account[] = [
  { id: uid(), streamId: 'main', type: 'bank', name: 'Bank BPOPP Tahap 1', openingBalance: 0 },
  { id: uid(), streamId: 'main', type: 'cash', name: 'Kas Bendahara BPOPP', openingBalance: 0 },
]

const reconciliations: Reconciliation[] = [
  { id: uid(), streamId: 'legacy-52jt', question: 'Apakah jejak Rp52.137.588 (RPK/BAPK) adalah dana terpisah, pagu perencanaan, atau pencatatan lama yang keliru?', conclusion: 'pending' },
]

export const defaultMasters: Masters = {
  school: {
    schoolCode: '20540318',
    receiptSchoolCode: 'SMK-YPM14',
    schoolName: 'SMK YPM 14 SUMOBITO',
    authority: 'DINAS PENDIDIKAN PROVINSI JAWA TIMUR',
    office: 'CABANG DINAS WILAYAH KAB. JOMBANG',
    city: 'Jombang',
  },
  officials, decrees, expenseCodes, categories, units, months, accounts, streams, reconciliations,
}

/* ==========================================================================
   MERGE & PENYIMPANAN — data browser lama tetap termuat:
   bagian yang sudah tersimpan dimenangkan; yang hilang/rusak diisi default.
   ========================================================================== */

export function mergeMasters(parsed: unknown): Masters {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return defaultMasters
  const p = parsed as Partial<Record<keyof Masters, unknown>>
  const arr = <K extends keyof Masters>(key: K): Masters[K] =>
    (Array.isArray(p[key]) ? p[key] : defaultMasters[key]) as Masters[K]
  const school =
    typeof p.school === 'object' && p.school !== null && !Array.isArray(p.school)
      ? { ...defaultMasters.school, ...(p.school as object) }
      : defaultMasters.school
  return {
    school,
    officials: arr('officials'),
    decrees: arr('decrees'),
    expenseCodes: arr('expenseCodes'),
    categories: arr('categories'),
    units: arr('units'),
    months: arr('months'),
    accounts: arr('accounts'),
    streams: arr('streams'),
    reconciliations: arr('reconciliations'),
  }
}

export const loadMasters = (): Masters => {
  try {
    const raw = localStorage.getItem(MASTERS_KEY)
    if (!raw) return defaultMasters
    return mergeMasters(JSON.parse(raw))
  } catch {
    return defaultMasters
  }
}

export const saveMasters = (m: Masters) => {
  try { localStorage.setItem(MASTERS_KEY, JSON.stringify(m)) } catch { /* penyimpanan penuh/diblokir — aplikasi tetap berjalan */ }
}