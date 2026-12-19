# Fase 4a — RKAS Berversi (BudgetPlan): Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** RKAS menjadi lapisan berversi di atas data existing: `BudgetPlan` (awal/perubahan, status draft→submitted→approved→revoked, snapshot penand tangan, supersedesId) + `BudgetPlanItem` (pohon kelompok→item, alokasi TW/bulan, reported dipertahankan), dengan migrasi eksplisit 24 item 2026 (ID dipertahankan agar realisasi transaksi tetap tertaut) dan tampilan planner di halaman RKAS.

**Architecture:** Logika murni (migrasi, pohon, transisi status, snapshot) di `src/lib/rkas.ts` dengan TDD penuh; UI planner sebagai komponen baru `src/components/RkasPlanner.tsx` yang dirender `RkasPage` bila plan ada — halaman legacy (list flat `BudgetItem`) TETAP utuh sebagai fallback + pintu migrasi. `BudgetItem` lama tidak dihapus/diubah; plan adalah lapisan terpisah (prinsip: tanpa auto-koreksi, fungsi lama tidak dihilangkan).

**Tech Stack:** React 19 + Vite 6 + TypeScript strict, Vitest, localStorage (`simbopp-ypm-data-v1` + masters), lucide-react. TANPA dependensi baru di 4a.

**Spec:** `docs/superpowers/specs/2026-12-18-desain-modul-bpopp-laporan.md` — bagian 3.2 (BudgetPlan & BudgetPlanItem), 3.5 (BudgetItem → BudgetPlanItem; component → categoryId), 5.2 (alur susun→ajukan→sahkan→versi perubahan), 6 (struktur RKAS + blok sah: Kepala Cabang +NIP, Kepala Sekolah, Bendahara), 8.2, 9 (Fase 4), 10 (keputusan #1, #3, #6).

**Scope check (writing-plans):** Fase 4 design doc = dua subsistem independen → dipecah: **4a (plan ini) = RKAS berversi**; **4b (plan berikutnya) = generator dokumen PDF/XLSX/DOCX** (memutuskan dependensi DOCX saat itu). 4a berdiri sendiri sebagai software yang bekerja.

## Global Constraints

- Gerbang tiap task: `npx tsc -b --pretty false && npx vitest run && npm run build` — semua hijau (`gate.sh` workspace SDD, via `cmd /c`).
- **Tanpa dependensi baru** di Fase 4a (DOCX = keputusan 4b).
- **Fungsi lama tidak dihilangkan**: `BudgetItem`, `RkasPage` legacy, `rkasSort`, ekspor RKAS existing — semua tetap ada & bekerja.
- **Tanpa auto-koreksi**: migrasi hanya atas aksi user eksplisit (tombol + konfirmasi + audit); transisi status hanya via UI; alokasi melebihi pagu = peringatan, bukan blokir/perbaikan.
- **Realisasi tidak boleh putus**: `Transaction.budgetId` menunjuk `BudgetItem.id`; item hasil migrasi MEMPERTAHANKAN id yang sama → `realizationOf` tetap bekerja untuk item plan.
- Satu plan `awal` per (tahun, stream); versi perubahan boleh banyak (masing-masing `supersedesId`); plan approved → read-only.
- Rupiah tanpa desimal; UI Indonesia; nomenklatur BPOPP; `noUnusedLocals` aktif.
- Data browser lama tetap termuat (backfill `{...demo, ...parsed}`).
- Dev server smoke: `Start-Process cmd.exe '/c npx vite --port 5199 --strictPort' -WindowStyle Hidden`; origin `localhost:5199`.

## Keputusan desain yang mengikat task (turunan spec + celah yang ditutup)

1. **Migrasi eksplisit & idempoten**: tombol "Migrasi ke RKAS berversi" (canEdit, hanya bila `plans.length === 0`) → konfirmasi → `migrateBudgetItems` → audit `CREATE/budget_plan`. Setelah ada plan, tombol hilang (migrasi ulang tidak mungkin). `BudgetItem` lama TIDAK dihapus (arsip + referensi).
2. **Bentuk hasil migrasi** (data 2026 terverifikasi: 24 item, komponen `1.5 Sarana Prasarana` + `1.6 Jasa GTT/PTT`, total 236.732.832, semua `active`):
   - 1 `BudgetPlan`: `format: 'official'` (komponen 1.5/1.6 = format resmi), `versionType: 'awal'`, `status: 'approved'` (data historis sudah disahkan), `approvedAt` = waktu migrasi, `signatoriesSnapshot: []` + `note` provenans: penand tangan dokumen asli 2026 adalah **Nur Said, S.Pd** (Kepala, historis) & **Eko Redjo Sunariyanto** (Kepala Cabang) — snapshot pejabat AKTUAL tidak dikarang (prinsip bukti §3.1). *Keputusan ini untuk dikonfirmasi saat review plan.*
   - Group item per komponen unik (urutan kemunculan): `level: 'group'`, `groupLabel` = teks komponen, `amount: 0`.
   - Item: **`id` = `BudgetItem.id` asli**, `parentItemId` = id group komponen, `level: 'item'`, `categoryId` = kategori master yang `canonicalCode`-nya terkandung dalam teks komponen (1.5/1.6), `amount = volume × unitPrice`, `reported` dipertahankan, `importSource: 'migration'`, `allocations: []` (alokasi TW dokumen asli tidak ikut dalam impor 2026 — user mengisi di planner).
3. **Snapshot penand tangan untuk pengesahan plan BARU** (alur submit→approve): per peran `kepala_cabang` → `kepala_sekolah` → `bendahara_bopp`, prioritas `terverifikasi` → `menunggu_sk` (historis TIDAK diambil otomatis); peran tanpa kandidat → omit dari snapshot + peringatan UI. Bentuk: `{ role: string; name: string; nip?: string }`.
4. **Transisi status** (`PLAN_TRANSITIONS`): `draft → submitted`; `submitted → approved | draft` (tolak/kembalikan); `approved → revoked` (aksi admin eksplisit + audit); `revoked → (tidak ada)`. Versi perubahan: dari plan approved → plan baru `versionType: 'perubahan'`, `supersedesId` = id plan sumber, `status: 'draft'`, item disalin (id BARU — item plan berbeda identitas); plan sumber TETAP approved (tidak di-revoke otomatis).
5. **Alokasi**: `format 'official'` → `allocations: {tw: 1..4, amount}`; `format 'tw'` → `monthAllocations: {month: 1..12, amount}`. Σ alokasi > amount → peringatan hint merah (tidak memblokir save). Σ = amount → hint hijau "pas". Kurang → hint netral "sisa X".
6. **Total plan** = Σ `amount` item level `item`; ditampilkan vs pagu stream (`masters.streams`) sebagai referensi — tidak memblokir.
7. **Level `code`** ada di tipe (spec) tetapi TIDAK dipakai UI 4a (YAGNI); `expenseCodeId` tetap dapat di-set per item via dropdown master kode belanja.
8. **RkasPage sebagai router**: `plans.length > 0` → render `RkasPlanner` (komponen baru); selain itu → list legacy existing + tombol migrasi. Props App tidak berubah bentuknya secara destruktif — hanya DITAMBAH (plans, planItems, masters, handlers).

## Review Focus

1. **Migrasi mempertahankan ID item** → realisasi transaksi (`budgetId`) tetap muncul di planner — dipatok test `migrateBudgetItems` (Task 1) + smoke Task 2 (kolom realisasi ≠ 0 untuk item yang punya transaksi).
2. **Migrasi tidak menduplikasi & tidak bisa diulang** (plans kosong = prasyarat; BudgetItem utuh) — dipatok test + guard UI (Task 1–2).
3. **Plan approved read-only; versi perubahan tidak menghancurkan versi lama** (supersedesId; sumber tetap approved) — dipatok test `canTransition` + aturan UI (Task 4) + smoke.
4. **Σ alokasi > amount = peringatan, bukan blokir/auto-fix** — dipatok aturan UI + smoke (Task 3).
5. **Browser lama tanpa key `plans`/`planItems`** tetap load tanpa crash — dipatok test store (Task 1).

---

### Task 1: Tipe + `src/lib/rkas.ts` (migrasi, pohon, transisi, snapshot) + backfill store — TDD

**Files:**
- Modify: `src/types.ts` (`BudgetPlan`, `BudgetPlanItem`, `BudgetPlanSignatory`; `AppData` += `plans`, `planItems`)
- Modify: `src/lib/store.ts` (`demo` += `plans: [], planItems: []`)
- Create: `src/lib/rkas.ts`
- Test: `src/lib/rkas.test.ts`, `src/lib/store.test.ts` (tambah 1 test)

**Interfaces:**
- Consumes: `BudgetItem`, `Official`, `ActivityCategory`, `FundingStream` (existing/Fase 1); `uid` (format).
- Produces (dipakai Task 2–4):
  - `type BudgetPlanSignatory = { role: string; name: string; nip?: string }`
  - `type BudgetPlan = { id: string; year: number; streamId: string; format: 'official' | 'tw'; versionType: 'awal' | 'perubahan'; supersedesId?: string; status: 'draft' | 'submitted' | 'approved' | 'revoked'; approvedAt?: string; signatoriesSnapshot: BudgetPlanSignatory[]; semesterLabel?: string; note?: string }`
  - `type BudgetPlanItem = { id: string; planId: string; parentItemId?: string; level: 'group' | 'code' | 'item'; groupLabel?: string; expenseCodeId?: string; categoryId?: string; description: string; volume: number; unit: string; unitPrice: number; amount: number; allocations: { tw: number; amount: number }[]; monthAllocations?: { month: number; amount: number }[]; reported: boolean; importSource?: string }`
  - `migrateBudgetItems(a: { budgets: BudgetItem[]; year: number; streamId: string; categories: ActivityCategory[] }): { plan: BudgetPlan; items: BudgetPlanItem[] }`
  - `buildTree(items: BudgetPlanItem[]): { group?: BudgetPlanItem; items: BudgetPlanItem[] }[]`
  - `allocSum(allocations: { tw: number; amount: number }[]): number`
  - `PLAN_TRANSITIONS: Record<BudgetPlan['status'], BudgetPlan['status'][]>` + `canTransition(from: BudgetPlan['status'], to: BudgetPlan['status']): boolean`
  - `snapshotSignatories(officials: Official[]): BudgetPlanSignatory[]`
  - `planTotal(items: BudgetPlanItem[]): number` (Σ level 'item')

- [ ] **Step 1: Tulis test yang GAGAL** — `src/lib/rkas.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { migrateBudgetItems, buildTree, allocSum, canTransition, PLAN_TRANSITIONS, snapshotSignatories, planTotal } from './rkas'
import type { BudgetItem, Official, ActivityCategory, BudgetPlanItem } from '../types'

const bi = (o: Partial<BudgetItem> = {}): BudgetItem => ({
  id: o.id || 'RKAS-001', year: 2026, code: o.code || 'RKAS-001', component: o.component || '1.5 Sarana Prasarana',
  description: o.description || 'AC DAIKIN 2 PK', volume: o.volume ?? 1, unit: o.unit || 'unit',
  unitPrice: o.unitPrice ?? 9000000, status: 'active', createdAt: '', ...o,
})
const officials: Official[] = [
  { id: 'o1', names: { canonical: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', variants: [] }, positions: [{ role: 'kepala_cabang', verification: 'terverifikasi' }], nip: '197003161994121004' },
  { id: 'o2', names: { canonical: 'H. Maskuri, S.Ag', variants: [] }, positions: [{ role: 'kepala_sekolah', verification: 'menunggu_sk' }] },
  { id: 'o3', names: { canonical: 'Alfira Tri Emalia, S.Sos', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'menunggu_sk' }] },
  { id: 'o4', names: { canonical: 'Elok Mutoharoh', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'historis' }] },
]
const categories: ActivityCategory[] = [
  { id: 'c15', canonicalCode: '1.5', label: 'Pengadaan Sarana', aliases: [] },
  { id: 'c16', canonicalCode: '1.6', label: 'Jasa GTT/PTT', aliases: [] },
]

describe('migrateBudgetItems', () => {
  const budgets = [
    bi({ id: 'RKAS-001', description: 'AC DAIKIN 2 PK', volume: 1, unitPrice: 9000000 }),
    bi({ id: 'RKAS-002', component: '1.6 Jasa GTT/PTT', description: 'HONOR GTT', volume: 12, unit: 'bulan', unitPrice: 2500000, reported: true }),
  ]
  it('ID item dipertahankan (realisasi budgetId tidak putus)', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const leafs = items.filter(i => i.level === 'item')
    expect(leafs.map(i => i.id)).toEqual(['RKAS-001', 'RKAS-002'])
  })
  it('satu group per komponen unik; item anak group-nya', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const groups = items.filter(i => i.level === 'group')
    expect(groups.map(g => g.groupLabel)).toEqual(['1.5 Sarana Prasarana', '1.6 Jasa GTT/PTT'])
    const g15 = groups[0]
    expect(items.filter(i => i.parentItemId === g15.id).map(i => i.id)).toEqual(['RKAS-001'])
  })
  it('categoryId derived; amount = volume×unitPrice; reported dipertahankan', () => {
    const { items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    const leafs = items.filter(i => i.level === 'item')
    expect(leafs[0].categoryId).toBe('c15')
    expect(leafs[1].categoryId).toBe('c16')
    expect(leafs[0].amount).toBe(9000000)
    expect(leafs[1].amount).toBe(30000000)
    expect(leafs[1].reported).toBe(true)
    expect(leafs[0].reported).toBe(false)
  })
  it('plan: official/awal/approved; snapshot KOSONG + note provenans; streamId & year benar', () => {
    const { plan } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    expect(plan).toMatchObject({ year: 2026, streamId: 'main', format: 'official', versionType: 'awal', status: 'approved' })
    expect(plan.signatoriesSnapshot).toEqual([])
    expect(plan.note).toContain('Nur Said')
    expect(plan.note).toContain('Eko')
    expect(plan.approvedAt).toBeTruthy()
  })
  it('planId sama di plan & semua item; importSource migration', () => {
    const { plan, items } = migrateBudgetItems({ budgets, year: 2026, streamId: 'main', categories })
    expect(items.every(i => i.planId === plan.id)).toBe(true)
    expect(items.filter(i => i.level === 'item').every(i => i.importSource === 'migration')).toBe(true)
  })
})

describe('buildTree & planTotal & allocSum', () => {
  const g = (id: string, label: string): BudgetPlanItem => ({ id, planId: 'p', level: 'group', groupLabel: label, description: '', volume: 0, unit: '', unitPrice: 0, amount: 0, allocations: [], reported: false })
  const it = (id: string, parent: string, amount: number): BudgetPlanItem => ({ id, planId: 'p', parentItemId: parent, level: 'item', description: id, volume: 1, unit: 'u', unitPrice: amount, amount, allocations: [], reported: false })
  it('pohon: group → item mengikuti urutan kemunculan; item yatim tetap tampil', () => {
    const items = [g('g1', 'A'), it('i1', 'g1', 100), g('g2', 'B'), it('i2', 'g2', 200), it('i3', 'g-x', 50)]
    const tree = buildTree(items)
    expect(tree.map(t => t.group?.groupLabel ?? '(tanpa kelompok)')).toEqual(['A', 'B', '(tanpa kelompok)'])
    expect(tree[0].items.map(i => i.id)).toEqual(['i1'])
    expect(tree[2].items.map(i => i.id)).toEqual(['i3'])
  })
  it('planTotal hanya level item; allocSum menjumlah', () => {
    const items = [g('g1', 'A'), it('i1', 'g1', 100), it('i2', 'g1', 250)]
    expect(planTotal(items)).toBe(350)
    expect(allocSum([{ tw: 1, amount: 100 }, { tw: 2, amount: 50 }])).toBe(150)
    expect(allocSum([])).toBe(0)
  })
})

describe('transisi status plan', () => {
  it('transisi valid: draft→submitted→approved; submitted→draft; approved→revoked', () => {
    expect(canTransition('draft', 'submitted')).toBe(true)
    expect(canTransition('submitted', 'approved')).toBe(true)
    expect(canTransition('submitted', 'draft')).toBe(true)
    expect(canTransition('approved', 'revoked')).toBe(true)
  })
  it('transisi invalid: approved→draft, revoked→apa pun, draft→approved (lompat)', () => {
    expect(canTransition('approved', 'draft')).toBe(false)
    expect(canTransition('revoked', 'draft')).toBe(false)
    expect(canTransition('draft', 'approved')).toBe(false)
    expect(PLAN_TRANSITIONS.revoked).toEqual([])
  })
})

describe('snapshotSignatories', () => {
  it('per peran kepala_cabang→kepala_sekolah→bendahara_bopp; terverifikasi dulu, menunggu_sk berikutnya', () => {
    const s = snapshotSignatories(officials)
    expect(s).toHaveLength(3)
    expect(s[0]).toMatchObject({ role: 'Kepala Cabang Dinas', name: 'Eko Redjo Sunariyanto, S.Pd., M.Pd.', nip: '197003161994121004' })
    expect(s[1]).toMatchObject({ role: 'Kepala Sekolah', name: 'H. Maskuri, S.Ag' })
    expect(s[2]).toMatchObject({ role: 'Bendahara BPOPP', name: 'Alfira Tri Emalia, S.Sos' })
  })
  it('historis TIDAK diambil otomatis; peran tanpa kandidat omit', () => {
    const onlyHistoris: Official[] = [{ id: 'o4', names: { canonical: 'Elok Mutoharoh', variants: [] }, positions: [{ role: 'bendahara_bopp', verification: 'historis' }] }]
    expect(snapshotSignatories(onlyHistoris)).toEqual([])
  })
})
```

Tambahkan di `src/lib/store.test.ts`:

```ts
  it('data lama tanpa plans/planItems → diisi [] (tidak crash)', () => {
    const lama = { openingBalance: 0, budgets: [], transactions: [], disbursements: [], inventory: [], documents: [], audit: [], receipts: [], receiptCounters: [], closings: [], inspections: [] }
    localStorage.setItem('simbopp-ypm-data-v1', JSON.stringify(lama))
    const d = loadData()
    expect(d.plans).toEqual([])
    expect(d.planItems).toEqual([])
  })
```

- [ ] **Step 2: Jalankan test → GAGAL** — Run: `cmd /c "npx vitest run src/lib/rkas.test.ts src/lib/store.test.ts"` — Expected: FAIL.
- [ ] **Step 3: Implementasi**:
  - `src/types.ts`: tipe persis Interfaces di atas; `AppData` += `plans: BudgetPlan[]; planItems: BudgetPlanItem[]`.
  - `src/lib/store.ts`: `demo` += `plans: [], planItems: []`.
  - `src/lib/rkas.ts`:
    - `migrateBudgetItems` (keputusan #2): group per komponen unik (urutan kemunculan, `groupLabel` = teks komponen); item id dipertahankan; `categoryId` = `categories.find(c => component.includes(c.canonicalCode))?.id`; `amount = volume × unitPrice`; plan approved + `signatoriesSnapshot: []` + note provenans persis: `'Migrasi dari RKAS 2026 — penand tangan dokumen asli: Nur Said, S.Pd (Kepala Sekolah, historis) & Eko Redjo Sunariyanto (Kepala Cabang Dinas). Snapshot pejabat aktual dikosongkan (bukti §3.1). Alokasi TW diisi di planner.'`
    - `buildTree`: kelompokkan item per `parentItemId`; urutan group = kemunculan pertama di array; item dengan parent tak dikenal / tanpa parent → kelompok `(tanpa kelompok)` (group: undefined) di akhir.
    - `allocSum`, `planTotal`, `PLAN_TRANSITIONS`, `canTransition`, `snapshotSignatories` (keputusan #3; label peran: `kepala_cabang`→'Kepala Cabang Dinas', `kepala_sekolah`→'Kepala Sekolah', `bendahara_bopp`→'Bendahara BPOPP').
- [ ] **Step 4: Jalankan test → HIJAU** — Run: `cmd /c "npx vitest run"` — Expected: PASS (73 + semua baru).
- [ ] **Step 5: GATE + commit**:
```
cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
git add src/types.ts src/lib/store.ts src/lib/rkas.ts src/lib/rkas.test.ts src/lib/store.test.ts src/App.tsx src/lib/masters.test.ts
git commit -m "feat(fase4a): tipe BudgetPlan/Item + lib/rkas.ts (migrasi ID-preserving, pohon, transisi, snapshot) + backfill + test"
```
(Catat: `src/App.tsx` & `src/lib/masters.test.ts` hanya ikut bila literal AppData perlu field baru — pola Fase 2–3.)

---

### Task 2: RkasPage router + tombol migrasi + tampilan planner read-only

**Files:**
- Create: `src/components/RkasPlanner.tsx` (Task 2: read-only — daftar plan, pohon kelompok/item, realisasi, total vs pagu stream)
- Modify: `src/pages/RkasPage.tsx` (props += plans/planItems/masters/handlers; router: plan ada → planner; tidak → list legacy + tombol "Migrasi ke RKAS berversi")
- Modify: `src/App.tsx` (state handlers plan; `migrateToPlans()` = konfirmasi + `migrateBudgetItems` + audit `CREATE/budget_plan`; kirim props)

**Interfaces:**
- Consumes: `migrateBudgetItems`, `buildTree`, `planTotal` (Task 1); `realizationOf` (App existing — dipakai per item plan via `budgetId = item.id`); `masters.streams` (pagu referensi).
- Produces (Task 3–4): komponen `RkasPlanner` dengan props `{ plans, planItems, masters, year, canEdit, realizationOf, onCreatePlan?, onSavePlanItem?, onDeletePlanItem?, onAddGroup?, onTransition?, onCreatePerubahan?, onToggleReported? }` — Task 2 hanya memakai subset read-only; Task 3–4 mengaktifkan sisanya. (Tombol migrasi hidup di sisi legacy RkasPage, bukan di planner — planner hanya dirender saat plan sudah ada.)

**Aturan UI (binding):**
- **Legacy (plans kosong)**: list flat existing TIDAK diubah + panel aksi: tombol **Migrasi ke RKAS berversi** (canEdit) → `confirm('Migrasi 24 item RKAS menjadi plan berversi? ID item dipertahankan agar realisasi tetap tertaut; data lama tidak dihapus.')` → `migrateBudgetItems` → audit `CREATE/budget_plan` detail `Migrasi RKAS {year} · {n} item · total {idr}`.
- **Planner read-only**:
  - Dropdown/selector plan: `{versionType === 'awal' ? 'RKAS Awal' : 'Perubahan'} · {semesterLabel ?? ''} · status pill` (+ "disupersed oleh" bila ada plan lain yang `supersedesId` = plan ini).
  - Tabel pohon: baris group (kolom gabungan, bold, `groupLabel`) → baris item (URAIAN · VOLUME · SATUAN · H.SATUAN · JUMLAH · REALISASI · % · Lapor pill). Kolom realisasi = `realizationOf(item.id)`; % = realisasi/JUMLAH.
  - Footer: TOTAL plan (`planTotal`) vs pagu stream (`masters.streams.find(s => s.id === plan.streamId)?.totalAmount`) + selisih.
  - Plan `note` (migrasi) tampil sebagai hint bila ada.
- canEdit=false (role kepala_sekolah) → planner tetap tampil read-only penuh.

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (localhost:5199; snapshot & pulihkan):
  - (a) Tanpa plan: list legacy tampil + tombol migrasi ada.
  - (b) Migrasi → planner tampil: 2 group (1.5/1.6) + 24 item; total = 236.732.832; note migrasi tampil.
  - (c) Realisasi item tertaut transaksi ≠ 0 (cek via evaluate: item dengan budgetId terpakai).
  - (d) Audit Trail memuat entri migrasi; plan muncul di selector dengan status 'Ditujui' (approved).
  - (e) Pulihkan snapshot (hapus plans/planItems dari data uji) ATAU biarkan migrasi nyata bila data user — **keputusan: pulihkan** (browser in-app masih profil uji; user migrate sendiri nanti).
  - (f) 0 console error.
- [ ] **Step 4: Commit**:
```
git add src/components/RkasPlanner.tsx src/pages/RkasPage.tsx src/App.tsx
git commit -m "feat(fase4a): router RkasPage + migrasi eksplisit (ID-preserving, audit) + planner read-only (pohon, realisasi, total vs pagu)"
```

---

### Task 3: CRUD item plan (draft) + alokasi TW/bulan + reported

**Files:**
- Modify: `src/components/RkasPlanner.tsx` (editor item: modal tambah/edit; alokasi per item; toggle reported; hapus item draft)
- Modify: `src/App.tsx` (handlers `savePlanItem`, `deletePlanItem`, `togglePlanItemReported` + audit; hanya untuk plan status `draft`)

**Interfaces:**
- Consumes: `masters.expenseCodes` (dropdown kode belanja per item), `masters.categories` (categoryId), `allocSum` (Task 1).
- Produces: tidak ada konsumen baru di 4a.

**Aturan UI (binding):**
- Editor hanya aktif saat plan `status === 'draft'` (approved/submitted/revoked → tanpa tombol edit/hapus).
- **Modal item**: Uraian (wajib) · Volume (number ≥ 1) · Satuan (text; sarankan dari master satuan via datalist? — plain text, opsional hint alias) · Harga satuan (rupiahInput) · Kategori (dropdown master kategori → categoryId) · Kode belanja (dropdown master expenseCodes → expenseCodeId, opsional) · Kelompok induk (dropdown group plan ini, opsional → parentItemId) · Level tetap 'item'.
- **Alokasi** (di bawah field item, sesuai `format` plan): official → 4 input TW1..TW4 (rupiahInput); tw → input bulanJan..Des. Live: Σ alokasi vs JUMLAH → hint: merah bila Σ > amount ("alokasi melebihi jumlah — periksa"), hijau "pas" bila = , netral "sisa X" bila < . **Tidak memblokir save** (keputusan #5).
- `reported`: toggle pill di baris item (pola existing) — hanya draft.
- Hapus item (draft): confirm + audit `DELETE/budget_plan_item`. Group: dibuat otomatis saat item pertama dengan kelompok baru? TIDAK — Task 3 hanya item; group dibuat via tombol "Tambah kelompok" (modal: label) di planner draft.
- Audit: `CREATE/UPDATE/budget_plan_item` detail `{uraian} · {idr(amount)}`; group: `CREATE/budget_plan_group`.

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (snapshot & pulihkan; buat plan draft baru via Task 4? — TIDAK: Task 3 menguji pada plan migrasi yang SEMENTARA diturunkan ke draft via fixture data? TIDAK — aturan: tidak ada auto-koreksi. Solusi: smoke Task 3 memakai plan draft yang dibuat lewat "Buat plan baru" — tombol ini ada di Task 4. **Revisi urutan**: Task 3 juga menambahkan tombol "Buat plan baru" (modal: stream aktif + format auto dari stream + semesterLabel opsional + versionType awal; guard satu 'awal' per tahun+stream) sehingga ada plan draft untuk diuji. Plan draft baru tidak mengganggu plan migrasi (migrasi hanya saat plans kosong — setelah Task 2 smoke dipulihkan, plans kosong lagi).
  - (a) Buat plan draft (stream main, official) → planner pindah ke plan itu; tombol CRUD item aktif.
  - (b) Tambah kelompok "Uji" + 2 item → pohon benar; total benar.
  - (c) Alokasi item: isi TW1+TW2 melebihi jumlah → hint merah; save tetap jalan; Σ tampil.
  - (d) Toggle reported → pill berubah; audit tercatat.
  - (e) Hapus item → confirm; hilang; audit DELETE.
  - (f) Pulihkan snapshot; 0 console error.
- [ ] **Step 4: Commit**:
```
git add src/components/RkasPlanner.tsx src/App.tsx
git commit -m "feat(fase4a): CRUD item+kelompok plan draft + alokasi TW/bulan (peringatan, bukan blokir) + reported + audit"
```

---

### Task 4: Alur status — ajukan → sahkan (snapshot) → tolak → versi perubahan → cabut

**Files:**
- Modify: `src/components/RkasPlanner.tsx` (tombol transisi sesuai `PLAN_TRANSITIONS`; pratinjau snapshot saat pengesahan; tombol "Buat versi perubahan" pada plan approved; "Cabut" pada approved dengan konfirmasi)
- Modify: `src/App.tsx` (handlers `transitionPlan`, `createPerubahan` + audit; `createPerubahan` = plan baru `versionType:'perubahan'` + `supersedesId` + item disalin dengan id BARU + status draft; snapshot saat approve = `snapshotSignatories(masters.officials)` + `approvedAt`)

**Interfaces:**
- Consumes: `canTransition`, `PLAN_TRANSITIONS`, `snapshotSignatories` (Task 1).
- Produces: alur lengkap plan berversi (dipakai generator dokumen 4b: plan approved = sumber RKAS resmi).

**Aturan UI (binding):**
- Tombol aksi plan hanya untuk transisi valid: draft → **Ajukan** (→submitted); submitted → **Sahkan** (→approved; modal pratinjau: daftar snapshot penand tangan dari `snapshotSignatories` + peringatan peran yang omit) & **Kembalikan ke draft** (→draft); approved → **Buat versi perubahan** & **Cabut** (→revoked, konfirmasi tegas); revoked → read-only penuh.
- **Buat versi perubahan**: plan baru (id uid) `versionType:'perubahan'`, `supersedesId` = plan sumber, `status:'draft'`, `format` sama, `semesterLabel` sama; item disalin dengan **id baru** (`uid()` per item; `parentItemId` dipetakan ke id group baru yang bersesuaian); plan sumber TETAP approved; planner otomatis pindah ke plan baru; audit `CREATE/budget_plan` detail `Versi perubahan dari {label plan sumber} · {n} item`.
- Sahkan plan migrasi (approved) → tidak ada aksi (read-only) — konsisten dengan snapshot kosong + note provenans.
- Status pill: draft=netral, submitted=orange, approved=green, revoked=merah.
- Semua transisi tercatat audit (`UPDATE/budget_plan`).

- [ ] **Step 1: Implementasi** sesuai aturan binding.
- [ ] **Step 2: GATE** — Expected hijau.
- [ ] **Step 3: Smoke browser** (snapshot & pulihkan):
  - (a) Plan draft → Ajukan → pill 'Diajukan'; CRUD item nonaktif.
  - (b) Sahkan → modal snapshot (Eko/Maskuri/Alfira) → approved; read-only.
  - (c) Buat versi perubahan → plan baru draft + supersedesId; item id berbeda dari plan sumber; plan sumber tetap approved + badge "disupersed oleh".
  - (d) Plan submitted → Kembalikan → draft; CRUD aktif lagi.
  - (e) Plan approved → Cabut → revoked read-only; audit lengkap (CREATE/UPDATE per transisi).
  - (f) Pulihkan snapshot; 0 console error.
- [ ] **Step 4: Commit**:
```
git add src/components/RkasPlanner.tsx src/App.tsx
git commit -m "feat(fase4a): alur status plan (ajukan/sahkan+snapshot/tolak/versi perubahan/cabut) + audit"
```

---

### Task 5: Dokumentasi + merge + push + verifikasi CI/live

**Files:**
- Modify: `PRODUCT.md` (capabilities: RKAS → sebut berversi: plan awal/perubahan, status, alokasi TW, snapshot penand tangan; halaman tetap 13)
- Modify: `README.md` (struktur += `components/RkasPlanner.tsx`, `lib/rkas.ts`)

- [ ] **Step 1: Update dokumen + commit** (SEBELUM merge):
```
git add README.md PRODUCT.md
git commit -m "docs(fase4a): RKAS berversi di PRODUCT/README"
```
- [ ] **Step 2: GATE terakhir** — Expected hijau.
- [ ] **Step 3: Selesaikan branch** — skill `finishing-a-development-branch`: merge ke `main` lokal (preferensi user), push → GitHub Actions auto-deploy.
- [ ] **Step 4: Verifikasi live** — tunggu ~3–5 menit; `https://simbpopp-ypm.web.app`: bundle hash baru (beda dari `index-CDxn9RXy.js`), marker bundle (`Migrasi ke RKAS berversi`, `Buat versi perubahan`), 0 console error; GitHub API `actions/runs?head_sha=<merge sha>` → `success`.
- [ ] **Step 5: Laporan akhir ke user** — ringkasan 4a, keputusan migrasi (snapshot kosong + note provenans — minta konfirmasi), langkah berikutnya: **Fase 4b generator dokumen** (putusin dependensi DOCX) atau **Fase 5 mesin validasi**.

---

## Setelah task 5

- Catat hasil di ledger plan ini (`.superpowers/sdd/2026-12-19-bpopp-fase4a-rkas-berversi/progress.md`) — dibuat saat eksekusi.
- **Fase 4b (plan berikutnya)**: generator RKAS/kuitansi/BKU/RPK/BAPK PDF-XLSX-DOCX + template internal vs dinas + DocumentArtifact; keputusan dependensi DOCX (kandidat: `docx` npm, lazy-load pola jspdf/xlsx existing) dibahas di sana.
- Keputusan produk yang MASIH menunggu user (tidak blocker): filter periode Laporan; fitur lupa sandi; kebijakan register.