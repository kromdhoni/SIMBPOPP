# Fase 1 Modul BPOPP — Master Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun lapisan master data + model data Fase 1 modul BPOPP (identitas sekolah, pejabat, SK, kode belanja, kategori, satuan, bulan, akun, FundingStream dua aliran, rekonsiliasi) sebagai fondasi tipe data untuk Fase 2–6.

**Architecture:** Master data hidup di key localStorage TERPISAH `simbopp-ypm-masters-v1` (preseden: settings terpisah dari data agar reset tidak menghapus identitas). Seed bawaan dikode di `src/lib/masters.ts` (keputusan user terdokumentasi), merge `{...default, ...parsed}` sehingga data browser lama tetap termuat. UI: halaman baru "Master Data" (read-only dulu, lalu CRUD) mengikuti pola props eksplisit pasca-refactor. App menjadi pemilik state `masters` (pola sama dengan `data`).

**Tech Stack:** React 19 + Vite 6 + TypeScript 5.7, Vitest 3. Tidak ada dependensi baru.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` (bagian 3.1–3.2, 4, 9 Fase 1, 10) + keputusan user 2026-12-18/19.

## Global Constraints

- Tidak ada dependensi baru; tanpa backend; data localStorage (mode demo).
- Key localStorage: yang lama tidak berubah (`simbopp-ypm-data-v1`, `simbopp-ypm-settings-v1`, `simbopp-ypm-seen-stages-v1`) + baru: `simbopp-ypm-masters-v1`.
- UI bahasa Indonesia; uang via `idr()` (tanpa desimal); gaya kode padat + komentar Indonesia.
- Halaman yang sudah ada TIDAK berubah perilaku (masters bersifat aditif).
- Tidak ada auto-koreksi data; UI master netral (CRUD biasa + audit trail).
- GATE per task (disebut **GATE**): `cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"` → tsc exit 0 tanpa output, vitest semua lulus, build sukses (warning chunk-size non-blocking).
- Environment Windows: `npx`/`npm`/`git` via `cmd /c` atau refresh PATH PowerShell; server dev: pola `Start-Process cmd /c npx vite ...` (proses background harness sering di-reap); smoke browser via tab in-app (origin localhost punya sesi Firebase).
- Commit per task. Branch kerja: `bpopp-fase1-master-data` (dibuat dari `main` sebelum edit pertama — jangan commit implementasi ke main).
- Keputusan scope Fase 1 (dari spec + user): entitas `FiscalYear` TIDAK dibuat (settings.year sudahcovering tahun); `UnitMaster`/`MonthMaster` di-seed + TAMPIL SAJA di Fase 1 (CRUD menyusul Fase 5 bersama mesin anomali); template nomor kuitansi hanya field `receiptSchoolCode` dulu (perakitan nomor = Fase 2).

## Review Focus

Lima hal yang paling mungkin menggigit tetapi tidak tertangkap unit test logika; masing-masing dipaku ke task pemiliknya:

1. **Data browser lama tanpa key masters** harus tetap termuat dengan default seed, aplikasi tidak crash — dipaku: Task 1 test "loadMasters tanpa key -> defaultMasters".
2. **Setiap edit master wajib masuk Audit Trail** (prinsip "seluruh perubahan dapat ditelusuri") — dipaku: smoke Task 3 & 4 (edit satu entri → entri muncul di Audit Trail).
3. **Stream `unreconciled` (Rp52.137.588) tidak boleh tampil sebagai dana tersedia** dan statusnya bertahan lintas save/load — dipaku: Task 1 test round-trip + badge di smoke Task 2.
4. **"Reset data demo" tidak boleh menghapus masters** (key terpisah) — dipaku: Task 1 test independensi key + smoke Task 3.
5. **Pejabat historis tetap terbedakan dari aktif** (snapshot dokumen Fase 2+ dan R12/R13 Fase 5 bergantung pada `verification` + periode) — dipaku: Task 1 test field verifikasi + Task 4 round-trip.

---

### Task 1: Tipe masters + `src/lib/masters.ts` (seed, merge, load/save) + test TDD

**Files:**
- Modify: `src/types.ts` (tambah tipe masters)
- Create: `src/lib/masters.ts`
- Test: `src/lib/masters.test.ts`

**Interfaces:**
- Consumes: `uid` dari `./format`; pola merge `{...demo,...parsed}` dari `./store`.
- Produces (dipakai Task 2–4):
  - `src/types.ts`: `OfficialRole`, `VerificationStatus`, `Official`, `Decree`, `ExpenseCode`, `ActivityCategory`, `UnitMaster`, `MonthMaster`, `Account`, `FundingStream`, `Reconciliation`, `SchoolIdentity`, `Masters` (signature persis di Step 3).
  - `src/lib/masters.ts`: `MASTERS_KEY = 'simbopp-ypm-masters-v1'`; `defaultMasters: Masters`; `mergeMasters(parsed: unknown): Masters`; `loadMasters(): Masters`; `saveMasters(m: Masters): void`.

- [ ] **Step 1: Tulis test yang GAGAL** di `src/lib/masters.test.ts` — stub localStorage di top-level module (`globalThis.localStorage` object sederhana dengan getItem/setItem/removeItem + `_clear`), lalu describe/it berikut (nilai persis — jangan diubah):

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { defaultMasters, mergeMasters, loadMasters, saveMasters, MASTERS_KEY } from './masters'
import type { Masters } from '../types'

const store: Record<string, string> = {}
;(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
}
beforeEach(() => { for (const k of Object.keys(store)) delete store[k] })

describe('seed defaultMasters', () => {
  it('dua aliran: main aktif 236732832 cair 2026-05-26; legacy-52jt unreconciled 52137588 TANPA tanggal pencairan', () => {
    const main = defaultMasters.streams.find(s => s.id === 'main')!
    const legacy = defaultMasters.streams.find(s => s.id === 'legacy-52jt')!
    expect(main).toMatchObject({ totalAmount: 236732832, receivedDate: '2026-05-26', rkasFormat: 'official', status: 'active' })
    expect(main.disbursementRef).toBe('35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026')
    expect(legacy).toMatchObject({ totalAmount: 52137588, rkasFormat: 'tw', status: 'unreconciled' })
    expect(legacy.receivedDate).toBeUndefined()
    expect(legacy.disbursementRef).toBeUndefined()
  })
  it('legacy-52jt tanpa akun; main punya bank + kas openingBalance 0', () => {
    expect(defaultMasters.accounts.filter(a => a.streamId === 'legacy-52jt')).toHaveLength(0)
    const mainAcc = defaultMasters.accounts.filter(a => a.streamId === 'main')
    expect(mainAcc.map(a => a.type).sort()).toEqual(['bank', 'cash'])
    expect(mainAcc.every(a => a.openingBalance === 0)).toBe(true)
  })
  it('pejabat: Maskuri kepala(pending SK)+pemeriksa; Alfira bendahara(pending SK); Nur Said/Elok/Riza historis; varian Elok', () => {
    const by = (frag: string) => defaultMasters.officials.find(o => o.names.canonical.toUpperCase().includes(frag))!
    const maskuri = by('MASKURI')
    expect(maskuri.positions.some(p => p.role === 'kepala_sekolah' && p.verification === 'menunggu_sk')).toBe(true)
    expect(maskuri.positions.some(p => p.role === 'pemeriksa' && p.verification === 'terverifikasi')).toBe(true)
    expect(by('ALFIRA').positions.some(p => p.role === 'bendahara_bopp' && p.verification === 'menunggu_sk')).toBe(true)
    expect(by('NUR SAID').positions.every(p => p.verification === 'historis')).toBe(true)
    const elok = by('ELOK')
    expect(elok.names.variants).toContain('ELOK MUTOHATOH')
    expect(elok.positions.every(p => p.verification === 'historis')).toBe(true)
    expect(by('RIZA').positions.every(p => p.verification === 'historis')).toBe(true)
    expect(by('EKO').nip).toBe('197003161994121004')
  })
  it('tiga SK: pemeriksaan 400.3/3336/101.01/2026 (15 Juni 2026); bendahara 4604 (Jan–Jun 2026) & 4786 (Jul–Des 2026)', () => {
    expect(defaultMasters.decrees.find(d => d.kind === 'pemeriksaan_kas')).toMatchObject({ number: '400.3/3336/101.01/2026', date: '2026-06-15' })
    expect(defaultMasters.decrees.find(d => d.number === '4604/104/12/37/SK/VII/2025')).toMatchObject({ validFrom: '2026-01-01', validTo: '2026-06-30' })
    expect(defaultMasters.decrees.find(d => d.number === '4786/104/12/37/SK/VII/2026')).toMatchObject({ validFrom: '2026-07-01', validTo: '2026-12-31' })
    expect(defaultMasters.decrees).toHaveLength(3)
  })
  it('kategori: 5 kanonik; 1.4 memiliki alias 1.7', () => {
    expect(defaultMasters.categories.map(c => c.canonicalCode).sort()).toEqual(['1.1', '1.3', '1.4', '1.5', '1.6'])
    expect(defaultMasters.categories.find(c => c.canonicalCode === '1.4')!.aliases).toContain('1.7')
  })
  it('bulan & satuan memuat alias typo dokumen', () => {
    expect(defaultMasters.months.find(m => m.month === 11)!.aliases).toContain('NOPEMBER')
    expect(defaultMasters.months.find(m => m.month === 2)!.aliases).toContain('PEBRUARI')
    expect(defaultMasters.units.find(u => u.canonical === 'Jam/Guru')!.aliases).toContain('GURU/JAM')
    expect(defaultMasters.months).toHaveLength(12)
  })
  it('empat kode belanja ter-seed', () => {
    expect(defaultMasters.expenseCodes.map(c => c.code).sort()).toEqual(['5.2.1.0.4.0.1', '5.2.2.2.7.0.1', '5.2.3.2.8.0.1', '5.2.3.2.8.0.2'])
  })
  it('rekonsiliasi legacy terbuka (pending) + identitas sekolah benar', () => {
    expect(defaultMasters.reconciliations).toHaveLength(1)
    expect(defaultMasters.reconciliations[0]).toMatchObject({ streamId: 'legacy-52jt', conclusion: 'pending' })
    expect(defaultMasters.school).toMatchObject({ schoolCode: '20540318', receiptSchoolCode: 'SMK-YPM14', schoolName: 'SMK YPM 14 SUMOBITO', city: 'Jombang' })
  })
})

describe('merge & load/save', () => {
  it('merge: bagian yang ada (termasuk array kosong) dimenangkan user; bagian hilang diisi default', () => {
    const merged = mergeMasters({ ...defaultMasters, streams: [], officials: [] })
    expect(merged.streams).toEqual([])
    expect(merged.decrees).toEqual(defaultMasters.decrees)
  })
  it('merge: input non-object/rusak -> defaultMasters penuh', () => {
    expect(mergeMasters('rusak')).toEqual(defaultMasters)
    expect(mergeMasters(null)).toEqual(defaultMasters)
    expect(mergeMasters({ school: 123 })).toEqual(defaultMasters)
  })
  it('loadMasters tanpa key -> default; round-trip save/load memertahankan status unreconciled + edit user', () => {
    expect(loadMasters()).toEqual(defaultMasters)
    const custom: Masters = { ...defaultMasters, streams: defaultMasters.streams.map(s => s.id === 'legacy-52jt' ? { ...s, name: 'Diubah user' } : s) }
    saveMasters(custom)
    const loaded = loadMasters()
    expect(loaded.streams.find(s => s.id === 'legacy-52jt')).toMatchObject({ name: 'Diubah user', status: 'unreconciled' })
  })
  it('Review Focus #4: saveData (key data) tidak menyentuh key masters', async () => {
    const { saveData } = await import('./store')
    saveMasters({ ...defaultMasters, school: { ...defaultMasters.school, city: 'TestCity' } })
    saveData({ openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [] })
    expect(loadMasters().school.city).toBe('TestCity')
  })
  it('MASTERS_KEY adalah simbopp-ypm-masters-v1', () => {
    expect(MASTERS_KEY).toBe('simbopp-ypm-masters-v1')
  })
})
```

- [ ] **Step 2: Jalankan test — HARUS GAGAL** (modul `./masters` belum ada).
  Run: `cmd /c "npx vitest run src/lib/masters.test.ts"`
  Expected: FAIL "Cannot find module './masters'".

- [ ] **Step 3: Tambah tipe di `src/types.ts`** (append, signature persis):

```ts
export type OfficialRole = 'kepala_sekolah' | 'bendahara_bopp' | 'bendahara_pengeluaran_pembantu' | 'pemeriksa' | 'kepala_cabang' | 'operator'
export type VerificationStatus = 'terverifikasi' | 'menunggu_sk' | 'historis'
export type Official = { id: string; names: { canonical: string; variants: string[] }; positions: { role: OfficialRole; validFrom?: string; validTo?: string; verification: VerificationStatus }[]; nip?: string; note?: string }
export type Decree = { id: string; kind: 'pemeriksaan_kas' | 'pengangkatan_bendahara'; number: string; date?: string; issuer: string; validFrom?: string; validTo?: string }
export type ExpenseCode = { id: string; code: string; label: string }
export type ActivityCategory = { id: string; canonicalCode: string; label: string; aliases: string[]; formatMapping?: { official?: string; tw?: string } }
export type UnitMaster = { id: string; canonical: string; aliases: string[] }
export type MonthMaster = { id: string; month: number; canonical: string; aliases: string[] }
export type Account = { id: string; streamId: string; type: 'bank' | 'cash'; name: string; reference?: string; openingBalance: number }
export type FundingStream = { id: string; name: string; totalAmount: number; receivedDate?: string; disbursementRef?: string; rkasFormat: 'official' | 'tw'; status: 'active' | 'unreconciled' }
export type Reconciliation = { id: string; streamId: string; question: string; conclusion: 'separate_fund' | 'planning_ceiling' | 'old_error' | 'pending'; resolutionNote?: string; resolvedBy?: string; resolvedAt?: string }
export type SchoolIdentity = { schoolCode: string; receiptSchoolCode: string; schoolName: string; authority: string; office: string; city: string }
export type Masters = { school: SchoolIdentity; officials: Official[]; decrees: Decree[]; expenseCodes: ExpenseCode[]; categories: ActivityCategory[]; units: UnitMaster[]; months: MonthMaster[]; accounts: Account[]; streams: FundingStream[]; reconciliations: Reconciliation[] }
```

- [ ] **Step 4: Buat `src/lib/masters.ts`** — `MASTERS_KEY`, `defaultMasters` (seed nilai PERSIS di bawah), `mergeMasters` (pure: non-object → default; object → per-section: array sections dimenangkan jika `Array.isArray`, `school` di-merge `{...default.school, ...parsed.school}` jika object; section lain yang tidak valid → default), `loadMasters` (try/catch → `mergeMasters(JSON.parse(raw))`, tanpa key/rusak → `defaultMasters`), `saveMasters` (try/catch JSON.stringify). id entitas seed: `uid()` kecuali stream id tetap `'main'` dan `'legacy-52jt'`.

**Isi seed `defaultMasters` (nilai persis — keputusan user terdokumentasi):**
- `school`: `{ schoolCode:'20540318', receiptSchoolCode:'SMK-YPM14', schoolName:'SMK YPM 14 SUMOBITO', authority:'DINAS PENDIDIKAN PROVINSI JAWA TIMUR', office:'CABANG DINAS WILAYAH KAB. JOMBANG', city:'Jombang' }`
- `officials` (6, urutan bebas):
  1. `H. Maskuri, S.Ag` — positions: `[{role:'kepala_sekolah', verification:'menunggu_sk'}, {role:'pemeriksa', verification:'terverifikasi'}]`; note: 'Kepala sekolah aktif terbaru (keputusan user 2026-12-18) — menunggu verifikasi SK; pemeriksa per SK Dinas 400.3/3336/101.01/2026.'
  2. `Alfira Tri Emalia, S.Sos` — positions: `[{role:'bendahara_bopp', verification:'menunggu_sk'}]`; note: 'Bendahara BPOPP aktif terbaru (keputusan user 2026-12-18); nama tidak muncul di dokumen 2026 — menunggu verifikasi SK.'
  3. `Nur Said, S.Pd` — positions: `[{role:'kepala_sekolah', verification:'historis'}]`; note: 'Penand tangan RKAS 2026 (20 Jan) & BKU (15 Des 2026) — historis.'
  4. `Elok Mutoharoh` — variants: `['ELOK MUTOHATOH', 'Elok Mutohatoh']` — positions: `[{role:'bendahara_bopp', verification:'historis'}, {role:'bendahara_pengeluaran_pembantu', verification:'historis'}]`; note: 'Bendahara di BKU/RPK/BAPK 2026 — historis.'
  5. `Riza Ari Wahyuni, S.Pd` — positions: `[{role:'bendahara_bopp', verification:'historis'}]`; note: 'Template kuitansi lama — JANGAN dipakai otomatis sampai ada bukti jabatan sah.'
  6. `Eko Redjo Sunariyanto, S.Pd., M.Pd.` — nip `'197003161994121004'` — positions: `[{role:'kepala_cabang', verification:'terverifikasi'}]`; note: 'Kepala Cabang Dinas WILKAB Jombang — pengesahan RKAS.'
- `decrees` (3): `{kind:'pemeriksaan_kas', number:'400.3/3336/101.01/2026', date:'2026-06-15', issuer:'Kepala Dinas Pendidikan Provinsi Jawa Timur'}`; `{kind:'pengangkatan_bendahara', number:'4604/104/12/37/SK/VII/2025', issuer:'Kepala SMK YPM 14 SUMOBITO', validFrom:'2026-01-01', validTo:'2026-06-30'}`; `{kind:'pengangkatan_bendahara', number:'4786/104/12/37/SK/VII/2026', issuer:'Kepala SMK YPM 14 SUMOBITO', validFrom:'2026-07-01', validTo:'2026-12-31'}` (tanpa `date` — tanggal pasti SK tidak diketahui dari dokumen).
- `expenseCodes` (4): `5.2.1.0.4.0.1 Belanja Pegawai`; `5.2.2.2.7.0.1 Belanja Barang dan Jasa`; `5.2.3.2.8.0.1 Belanja Modal Peralatan Mesin`; `5.2.3.2.8.0.2 Belanja Modal Aset Tetap Lainnya`.
- `categories` (5): `1.1 Kegiatan Pembelajaran dan Ekstrakurikuler` aliases `['1.1 Kegiatan Pembelajaran & ekskul']`; `1.3 Kegiatan Evaluasi Pembelajaran` aliases `[]`; `1.4 Penyediaan Alat/Bahan/Media Pembelajaran` aliases `['1.7', '1.7 Bahan/Alat/Media Pembelajaran']`; `1.5 Pengadaan, Pemeliharaan, Perawatan, Sarana Prasarana dan Lingkungan Sekolah` aliases `[]`; `1.6 Jasa Tenaga Pendidikan GTT/PTT` aliases `[]`; semua `formatMapping: {}`.
- `units` (kanonik + alias varian dokumen): Buah `[BUAH/BUAH, buah]`; Set `[SET/SET, set]`; Kotak `[kotak]`; Rim `[rim, RIM]`; Lembar `[lembar, lbr]`; Meter `[meter]`; Botol `[botol]`; Tabung `[tabung]`; Orang `[orang]`; Jam `[jam]`; Bulan `[bulan]`; Lusin `[LUSIN, lusin]`; Pack `[PACK, pack, pak]`; Doz `[DOZ, doz]`; Box `[box]`; Ekssemplar `[eksemplar]`; Jam/Guru `[GURU/JAM, JAM/JAM, jam/guru]`; Guru `[GURU/GURU, guru]`; Orang/Hari `[orang/hari]`; Slop `[slop]`.
- `months` (12): Januari…Desember kanonik; Februari aliases `['PEBRUARI', 'pebruari']`; November aliases `['NOPEMBER', 'Nopember', 'nop']`; lainnya `[]`.
- `accounts` (2, keduanya streamId `'main'`): `{type:'bank', name:'Bank BPOPP Tahap 1', openingBalance:0}`; `{type:'cash', name:'Kas Bendahara BPOPP', openingBalance:0}`.
- `streams` (2): `{id:'main', name:'BPOPP Tahap 1', totalAmount:236732832, receivedDate:'2026-05-26', disbursementRef:'35.00/04.0/000743/LS/1.01.0.00.0.00.01.0000/P1/5/2026', rkasFormat:'official', status:'active'}`; `{id:'legacy-52jt', name:'Jejak RPK/BAPK (belum direkonsiliasi)', totalAmount:52137588, rkasFormat:'tw', status:'unreconciled'}`.
- `reconciliations` (1): `{streamId:'legacy-52jt', question:'Apakah jejak Rp52.137.588 (RPK/BAPK) adalah dana terpisah, pagu perencanaan, atau pencatatan lama yang keliru?', conclusion:'pending'}`.

- [ ] **Step 5: Jalankan test — HARUS LULUS** + GATE penuh.
  Run: `cmd /c "npx vitest run && npx tsc -b --pretty false"` → Expected: semua test lulus (18 lama + ~13 baru), tsc exit 0.

- [ ] **Step 6: Commit**

```
git add src/types.ts src/lib/masters.ts src/lib/masters.test.ts
git commit -m "feat(fase1): tipe master data + lib/masters.ts (seed keputusan user, merge backward-compatible) + 13 test"
```

---

### Task 2: Halaman Master Data (tampil saja) + navigasi + wiring App

**Files:**
- Create: `src/pages/MasterDataPage.tsx`
- Modify: `src/types.ts` (Page += `'Master Data'`), `src/components/nav.tsx` (item nav), `src/App.tsx` (state masters + case)

**Interfaces:**
- Consumes: `Masters` + `defaultMasters`-shaped data dari Task 1; `loadMasters`, `saveMasters` dari `./lib/masters`; `idr` dari `./lib/format`; ikon `Database` dari lucide-react.
- Produces (dipakai Task 3–4):
  - `src/types.ts`: `Page` bertambah literal `'Master Data'`.
  - `src/components/nav.tsx`: `nav` bertambah `{ name: 'Master Data', icon: Database }` (urutan terakhir, sesudah Pengaturan).
  - `src/pages/MasterDataPage.tsx`: `export type MasterDataPageProps = { masters: Masters }`; `export function MasterDataPage({ masters }: MasterDataPageProps)`.
  - `src/App.tsx`: state `const [masters, setMasters] = useState<Masters>(loadMasters)` + `useEffect(() => saveMasters(masters), [masters])`; `case 'Master Data': return <MasterDataPage masters={masters} />`.

- [ ] **Step 1: Buat `MasterDataPage.tsx`** — satu `<section className="panel animate-in">` per bagian, urutan: **Identitas Sekolah** (dl/definition list 6 field), **Pejabat** (tabel: Nama kanonik | Varian | Jabatan & periode (per baris posisi: label role + validFrom–validTo + pill verifikasi) | NIP | Catatan), **Surat Keputusan** (tabel: Jenis | Nomor | Tanggal | Penerbit | Berlaku), **Kode Belanja** (Kode | Label), **Kategori Kegiatan** (Kode kanonik | Label | Alias), **Satuan** (Kanonik | Alias — caption "Dikelola otomatis; CRUD menyusul Fase 5"), **Bulan** (12 baris: Nama | Alias), **Aliran Dana** (Nama | Pagu `idr()` | Format RKAS | Status pill: `active`→`pill green Aktif`, `unreconciled`→`pill orange Belum direkonsiliasi` | Tanggal cair | Ref) + sub-tabel **Rekonsiliasi** (Pertanyaan | Kesimpulan pill: `pending`→`pill orange Menunggu` | Catatan), **Akun** (Stream | Tipe | Nama | Saldo awal `idr()`; stream legacy-52jt tampil caption "belum memiliki akun — menunggu rekonsiliasi"). Label role memakai peta lokal `ROLE_LABEL: Record<OfficialRole, string>` (kepala_sekolah→'Kepala Sekolah', bendahara_bopp→'Bendahara BPOPP', bendahara_pengeluaran_pembantu→'Bendahara Pengeluaran Pembantu', pemeriksa→'Pemeriksa Kas', kepala_cabang→'Kepala Cabang Dinas', operator→'Operator').
- [ ] **Step 2: Update `src/types.ts`** — tambah `| 'Master Data'` ke union `Page`.
- [ ] **Step 3: Update `src/components/nav.tsx`** — impor `Database`, tambah item `nav` (bottomNav TIDAK berubah — 4 item + Lainnya).
- [ ] **Step 4: Update `src/App.tsx`** — state masters + effect save + `import { MasterDataPage } from './pages/MasterDataPage'` + `case 'Master Data'`.
- [ ] **Step 5: GATE** — Expected hijau (tsc 0, vitest semua, build sukses).
- [ ] **Step 6: Smoke browser** (dev server via Start-Process pola; origin localhost punya sesi): buka Master Data → semua 10 bagian ter-render; badge `unreconciled` tampil "Belum direkonsiliasi" (Review Focus #3); 10 halaman lama tetap bekerja; 0 console error (noise WS difilter).
- [ ] **Step 7: Commit**

```
git add src/pages/MasterDataPage.tsx src/types.ts src/components/nav.tsx src/App.tsx
git commit -m "feat(fase1): halaman Master Data (tampil) + nav + wiring App (state masters key terpisah)"
```

---

### Task 3: CRUD bagian datar (sekolah, SK, kode belanja, kategori, akun, aliran dana, rekonsiliasi) + audit trail

**Files:**
- Modify: `src/pages/MasterDataPage.tsx`, `src/App.tsx`

**Interfaces:**
- Consumes: props Task 2 + `log` dari `./lib/store` (pola audit existing).
- Produces (dipakai Task 4):
  - `MasterDataPageProps` bertambah: `onMutate: (next: Masters, action: 'CREATE' | 'UPDATE' | 'DELETE', entity: string, detail: string) => void`.
  - `App.tsx`: `const mutateMasters = (next: Masters, action: string, entity: string, detail: string) => { setMasters(next); setData(d => log(d, user, role, action, entity, detail)) }` — diteruskan ke `<MasterDataPage masters={masters} onMutate={mutateMasters} />`.

- [ ] **Step 1: Tambah prop `onMutate`** + gate `canEdit` — CRUD hanya tampil jika `canEdit` (role !== 'kepala_sekolah'), konsisten halaman lain. `MasterDataPage` butuh `canEdit` → tambah ke props: `canEdit: boolean` (App meneruskan).
- [ ] **Step 2: Editor per bagian** — modal reuse pola `Field` dari `./ui`; tombol Tambah/Edit (ikon Pencil)/Hapus (Trash2, `confirm(...)` seperti `removeItem` existing) per baris. Field per tipe:
  - Sekolah: 6 field text.
  - SK: kind (select 2 opsi), number, date (date, optional), issuer, validFrom/validTo (date, optional).
  - Kode Belanja: code, label.
  - Kategori: canonicalCode, label, aliases (text comma-separated → array; render balik array → join(', ')).
  - Akun: streamId (select dari streams), type (select bank/kas), name, reference (optional), openingBalance (number → `rupiahInput`).
  - Aliran Dana: name, totalAmount (number → rupiahInput), receivedDate (date, optional), disbursementRef (optional), rkasFormat (select official/tw), status (select active/unreconciled). **Hapus stream diblokir** jika masih ada akun/rekonsiliasi yang merujuk (`alert('Stream masih dipakai akun/rekonsiliasi...')`).
  - Rekonsiliasi: conclusion (select 4 opsi) + resolutionNote (textarea) — edit saja (resolve), tanpa tambah/hapus di Fase 1.
  - Semua mutasi lewat `onMutate(next, action, entity, detail)`; `detail` memuat nama entitas + nilai kunci (pola audit existing, mis. `'SK 4604/... diperbarui'`).
- [ ] **Step 3: GATE** — Expected hijau.
- [ ] **Step 4: Smoke browser** — (a) edit satu SK (ubah issuer) → simpan → tabel berubah + **Audit Trail menampilkan entri UPDATE** (Review Focus #2); (b) tambah kode belanja baru → muncul; (c) hapus → confirm → hilang + audit DELETE; (d) **Reset data demo** di Pengaturan → buka Master Data → masters UTUH (Review Focus #4); (e) role kepala_sekolah (simulasi di Pengaturan) → tombol CRUD hilang. 0 console error.
- [ ] **Step 5: Commit**

```
git add src/pages/MasterDataPage.tsx src/App.tsx
git commit -m "feat(fase1): CRUD master datar (sekolah/SK/kode/kategori/akun/stream/rekonsiliasi) + audit trail"
```

---

### Task 4: Editor Pejabat (posisi berulang + varian nama) + round-trip

**Files:**
- Modify: `src/pages/MasterDataPage.tsx` (bagian Pejabat → CRUD penuh)

**Interfaces:**
- Consumes: `onMutate`/`canEdit` Task 3; tipe `Official`, `OfficialRole`, `VerificationStatus` Task 1.

- [ ] **Step 1: Form pejabat** — field: canonical (text), variants (text comma-separated), nip (optional), note (textarea), dan **editor posisi berulang**: setiap baris = select role + validFrom (date) + validTo (date) + select verification (`terverifikasi|menunggu_sk|historis`) + tombol hapus baris; tombol "Tambah posisi". Simpan → `onMutate(next, 'CREATE'|'UPDATE', 'official', namaCanonical)`. Hapus pejabat → confirm + audit DELETE.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** — (a) tambah pejabat uji → tampil → hapus; (b) edit posisi Maskuri (verification select) → audit UPDATE tercatat; (c) varian Elok tetap `ELOK MUTOHATOH` setelah round-trip save (Review Focus #5); (d) 0 console error.
- [ ] **Step 4: Commit**

```
git add src/pages/MasterDataPage.tsx
git commit -m "feat(fase1): editor pejabat (posisi berulang + varian + status verifikasi SK) + audit"
```

---

### Task 5: Dokumentasi + merge + push + verifikasi CI/live

**Files:**
- Modify: `README.md`, `PRODUCT.md`

**Interfaces:**
- Consumes: semuanya; branch `bpopp-fase1-master-data` sudah selesai.

- [ ] **Step 1: Update dokumen + commit** — `PRODUCT.md`: capabilities "MVP, 10 halaman" → "11 halaman" + sebut Master Data; batasan teknis: tambah key `simbopp-ypm-masters-v1`. `README.md`: struktur `src/` tambah `pages/MasterDataPage.tsx` + catatan key masters. Commit dokumen SEBELUM merge (dokumen ikut masuk merge).

```
git add README.md PRODUCT.md
git commit -m "docs(fase1): capabilities 11 halaman + key masters di PRODUCT/README"
```

- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — gunakan skill `superpowers:finishing-a-development-branch`: merge ke `main` lokal (preferensi user yang dipertahankan dari refactor), push `main` → **GitHub Actions auto-deploy** (gerbang CI = safety net kedua).
- [ ] **Step 4: Verifikasi live** — tunggu ~3–5 menit; cek `https://simbpopp-ypm.web.app`: bundle hash baru (beda dari `index-CZTfA7Pc.js`), 0 console error di tab (hard reload ignoreCache); cek GitHub API `actions/runs` → conclusion `success` untuk SHA merge.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan Fase 1, seed yang terpasang, langkah user berikutnya (verifikasi SK pejabat; Fase 2).

---

## Setelah task 5

- Catat hasil di ledger plan ini (`.superpowers/sdd/bpopp-fase1-master-data/progress.md`) — dibuat saat eksekusi.
- Fase 2 (Transaksi+akun, Kuitansi, BKU otomatis) adalah plan berikutnya — design doc bagian 9.
- Keputusan produk yang MASIH menunggu user (tidak blocker Fase 1): filter periode Laporan; seksi bulan BKU layar; fitur lupa sandi; kebijakan register.