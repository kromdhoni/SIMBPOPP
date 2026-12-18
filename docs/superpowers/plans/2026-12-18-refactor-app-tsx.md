# Refactor App.tsx — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Memecah `src/App.tsx` (1.894 baris) menjadi modul fokus tanpa mengubah perilaku sama sekali.

**Architecture:** `App()` tetap pemilik tunggal state, CRUD, effects, dan derivasi data; helper murni pindah ke `src/lib/`, komponen UI leaf ke `src/components/`, 10 halaman ke `src/pages/*.tsx` dengan props eksplisit, form modal ke `EntityModal`. Hook `useSortable` TETAP di App dan hasil `{ sorted, th }` diteruskan sebagai props (posisi sort harus bertahan lintas navigasi).

**Tech Stack:** React 19, Vite 6, TypeScript 5.7, Vitest 3, lucide-react. Tidak ada dependensi baru.

**Spec:** `docs/superpowers/specs/2026-12-18-refactor-app-tsx-design.md`

## Global Constraints

- Nol perubahan perilaku: UI identik, alur identik, bentuk data identik.
- Key localStorage harus tetap: `simbopp-ypm-data-v1`, `simbopp-ypm-settings-v1`, `simbopp-ypm-seen-stages-v1`.
- Batas lazy-loading dipertahankan: `CashFlowChart` (recharts), `jspdf`, `jspdf-autotable`, `xlsx` tetap dimuat dinamis.
- Tidak menambah dependensi; tidak mengubah CSS; tidak mengubah skema data.
- Pertahankan gaya kode eksisting (padat, komentar Indonesia); JSX dipindah apa adanya — replace referensi lokal dengan props, jangan menulis ulang logika.
-Gerbang verifikasi (disebut **GATE**) dijalankan di akhir tiap task:
  ```
  cmd /c "npx tsc -b --pretty false && npx vitest run && npm run build"
  ```
  Expected: tsc tanpa output (exit 0) → vitest `18 passed` → build sukses. Warning chunk-size yang sudah ada sejak sebelumnya dianggap non-blocking (ledger Task 3).
- Lingkungan Windows ini: `npx`/`npm`/`git` dijalankan via `cmd /c`; di PowerShell baru, refresh PATH dulu:
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
- Tiap task = 1 commit terpisah. Regresi → `git revert` commit task tersebut, perbaiki, ulang.

## Review Focus

Empat hal yang paling mungkin "menggigit" pengguna akhir tapi tidak tertangkap unit test (keduanya diuji di Task 8):

1. **Sort bertahan lintas navigasi** — urutkan BKU kolom Saldo → buka Dashboard → kembali ke BKU → sort masih bertahan. Dipakai untuk halaman RKAS, BKU, Pencairan, Inventaris, Laporan, Audit Trail. Ditatap: Task 4–7 (hook tetap di App) + smoke Task 8.
2. **Berat bundle awal tidak berubah** — jspdf/xlsx/recharts tetap chunk terpisah; `dist/assets/` masih berisi chunk `jspdf`, `xlsx`, `CashFlowChart` terpisah dari `index-*.js`. Ditatap: inspeksi `dist/assets` di GATE Task 8.
3. **Alur edit modal utuh** — `startEdit` membuka modal bernilai tersimpan; `saveEdit` hanya menyimpan field yang disentuh (fallback `pick`); `cancelEdit` menutup modal. Regresi riwayat: root-cause G–I ledger Task 1. Ditatap: smoke Task 8.
4. **Drawer mobile** — Escape menutup, scrim menutup, kelas `drawer-open` aktif, FAB tersembunyi saat drawer terbuka. Ditatap: smoke Task 8 (viewport 390px).

---

### Task 1: Modul murni — exports, seenStages, constants, tipe, nav

**Files:**
- Create: `src/lib/exports.ts`, `src/lib/seenStages.ts`, `src/lib/constants.ts`, `src/components/nav.tsx`
- Modify: `src/types.ts` (tambah `Page`, `EditKind`), `src/App.tsx` (hapus definisi lokal, impor dari modul baru)

**Interfaces:**
- Consumes: `Transaction` dari `./types` (untuk `buildBkuRows`); `Role` untuk `roles`.
- Produces (dipakai task berikutnya):
  - `src/lib/exports.ts`: `type PdfMeta = { schoolName?: string; appName?: string; signatories?: string[] }`; `BURGUNDY_RGB: [number,number,number]`; `exportPdf(title: string, headers: string[], rows: any[][], fileName: string, meta?: PdfMeta): Promise<void>`; `exportXlsx(title, headers, rows, fileName): Promise<void>`; `exportCsv(rows: any[], name: string): void`; `dateInRange(d: string, from?: string, to?: string): boolean`; `type BkuRow = [string, string, number, number, number]`; `buildBkuRows(openingBalance: number, postedTx: Transaction[], from?: string, to?: string): BkuRow[]`.
  - `src/lib/seenStages.ts`: `SEEN_KEY`, `loadSeen(): Record<string,string>`, `saveSeen(v: Record<string,string>): void`.
  - `src/lib/constants.ts`: `roles: Record<Role, string>`, `DISB_STATUSES: string[]`.
  - `src/components/nav.tsx`: `nav: { name: Page; icon: LucideIcon }[]`, `bottomNav: { name: Page; icon: LucideIcon }[]`.
  - `src/types.ts`: `type Page` (10 literal halaman), `type EditKind = 'budget'|'transaction'|'disbursement'|'inventory'`.

- [ ] **Step 1: Pindahkan tipe `Page` dan `EditKind` ke `src/types.ts`** (append; isi persis sama dengan App.tsx baris 16–20).

- [ ] **Step 2: Buat `src/lib/exports.ts`** — pindahkan apa adanya dari App.tsx: `PdfMeta`, `BURGUNDY_RGB`, `exportPdf`, `exportXlsx`, `exportCsv`, `dateInRange`. Tambahkan `BkuRow` dan `buildBkuRows` hasil pemindahan `bkuRows()` (App.tsx baris 737–748):

```ts
export type BkuRow = [string, string, number, number, number]
export const buildBkuRows = (openingBalance: number, postedTx: Transaction[], from?: string, to?: string): BkuRow[] => {
  let s = openingBalance
  const rows: BkuRow[] = [['', 'Saldo awal', 0, 0, openingBalance]]
  ;[...postedTx]
    .filter(t => dateInRange(t.date, from, to))
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(t => {
      s += t.type === 'income' ? t.amount : -t.amount
      rows.push([t.date, t.description, t.type === 'income' ? t.amount : 0, t.type === 'expense' ? t.amount : 0, s])
    })
  return rows
}
```

- [ ] **Step 3: Buat `src/lib/seenStages.ts`** — pindahkan `SEEN_KEY`, `loadSeen`, `saveSeen` (App.tsx baris 171–177) apa adanya.

- [ ] **Step 4: Buat `src/lib/constants.ts`** — pindahkan `roles` (baris 35–40) dan `DISB_STATUSES` (baris 55) apa adanya.

- [ ] **Step 5: Buat `src/components/nav.tsx`** — pindahkan `nav` (baris 22–33) dan `bottomNav` (baris 876–881) sebagai konstanta modul; impor ikon dari `lucide-react` dan `Page` dari `../types`.

- [ ] **Step 6: Update `src/App.tsx`** — hapus definisi yang sudah pindah; impor dari modul baru; ganti pemanggilan `bkuRows()` dengan `buildBkuRows(data.openingBalance, posted, dateFrom, dateTo)`.

- [ ] **Step 7: GATE** — jalankan perintah GATE. Expected: exit 0, 18 test lulus, build sukses.

- [ ] **Step 8: Commit**

```
git add src/types.ts src/lib/exports.ts src/lib/seenStages.ts src/lib/constants.ts src/components/nav.tsx src/App.tsx
git commit -m "refactor(task 1): pindah helper murni ke lib/ + tipe Page/EditKind ke types.ts + nav"
```

---

### Task 2: `src/components/ui.tsx`

**Files:**
- Create: `src/components/ui.tsx`
- Modify: `src/App.tsx` (hapus definisi lokal, impor)

**Interfaces:**
- Consumes: `DocumentItem` dari `../types`.
- Produces:
  - `Field({ label, value, onChange, type?, placeholder? })`
  - `Empty({ text }: { text: string })`
  - `PeriodFilter({ from?, to?, onFrom, onTo })`
  - `SearchBox({ value, onChange, placeholder })`
  - `useSortable<T>(rows: T[], defaultKey: string, getVal?: (row: T, key: string) => any, defaultDir?: 1 | -1): SortResult<T>`
  - `type SortTh = (key: string, label: string, className?: string, style?: any) => ReactElement`
  - `type SortResult<T> = { sorted: T[]; th: SortTh }`
  - `DocPicker({ documents, selected, onToggle })`
  - `RAMP_STEPS = 11`, `rampFill(pct: number): number`, `RampMeter({ pct, label?, style? })`

- [ ] **Step 1: Buat `src/components/ui.tsx`** — pindahkan apa adanya dari App.tsx: `Field` (183–192), `Empty` (194–201), `PeriodFilter` (203–217), `SearchBox` (221–235), `useSortable` (238–270) — tambahkan tipe ekspor `SortTh`/`SortResult` (return type `useSortable`), `DocPicker` (272–296), `RAMP_STEPS`+`rampFill` (137–138), `RampMeter` (140–165). Semua `export function`/`export const`.

- [ ] **Step 2: Update `src/App.tsx`** — hapus definisi lokal; impor semua dari `./components/ui`.

- [ ] **Step 3: GATE** — expected hijau.

- [ ] **Step 4: Commit**

```
git add src/components/ui.tsx src/App.tsx
git commit -m "refactor(task 2): komponen UI leaf ke components/ui.tsx + tipe SortResult"
```

---

### Task 3: `LoginScreen` dan `TxTable`

**Files:**
- Create: `src/components/LoginScreen.tsx`, `src/components/TxTable.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `Field`, `Empty`, `useSortable` dari `./ui` (Task 2); `AppSettings` dari `../lib/settings`; `idr` dari `../lib/format`; `Transaction`, `DocumentItem` dari `../types`.
- Produces:
  - `LoginScreen({ onLogin: (email: string, password: string) => Promise<void>, settings: AppSettings })`
  - `TxTable({ rows: Transaction[], onEdit, onDelete, onToggleReported, canEdit, documents: DocumentItem[] })` — `onEdit: (id: string) => void`, `onDelete: (id: string) => void`, `onToggleReported: (id: string, reported: boolean) => void`. `FocusRail` tetap internal (tidak diekspor).

- [ ] **Step 1: Buat `src/components/LoginScreen.tsx`** — pindahkan `LoginScreen` (App.tsx 298–347) apa adanya; `export function LoginScreen`.

- [ ] **Step 2: Buat `src/components/TxTable.tsx`** — pindahkan `TxTable` (1815–1891) dan `FocusRail` (1769–1813); `FocusRail` tidak diekspor; `export function TxTable`.

- [ ] **Step 3: Update `src/App.tsx`** — hapus kedua definisi; impor `LoginScreen` dan `TxTable`.

- [ ] **Step 4: GATE** — expected hijau.

- [ ] **Step 5: Commit**

```
git add src/components/LoginScreen.tsx src/components/TxTable.tsx src/App.tsx
git commit -m "refactor(task 3): LoginScreen + TxTable/FocusRail ke components/"
```

---

### Task 4: `DashboardPage` dan `RkasPage`

**Files:**
- Create: `src/pages/DashboardPage.tsx`, `src/pages/RkasPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `SortResult`, `RampMeter`, `Empty`, `SearchBox`, `TxTable` (Task 2–3); `buildBkuRows` tidak dipakai di sini; `Page` dari types.
- Produces (props pages, dipakai App):

```ts
export type DashboardPageProps = {
  year: number
  planned: number; received: number; spent: number; current: number
  t0: string
  todayTxCount: number
  inToday: number; outToday: number
  chart: { month: string; masuk: number; keluar: number }[]
  budgetsThisYearCount: number
  postedCount: number
  unrealisasiCount: number
  documentsCount: number
  inventoryCount: number
  recentTx: Transaction[]            // tx.slice(0, 5)
  documents: DocumentItem[]
  canEdit: boolean
  onEditTx: (id: string) => void     // startEdit('transaction', id)
  onDeleteTx: (id: string) => void   // removeItem('transaction', id)
  onToggleReported: (id: string, reported: boolean) => void
  onNavigate: (page: Page) => void   // tombol "Lihat semua"
}

export type RkasPageProps = {
  sort: SortResult<BudgetItem>       // rkasSort
  query: string; onQuery: (v: string) => void
  canEdit: boolean
  realizationOf: (budgetId: string) => number
  onToggleReported: (id: string, reported: boolean) => void  // markBudgetReported
  onEdit: (id: string) => void       // startEdit('budget', id)
  onDelete: (id: string) => void     // removeItem('budget', id)
  onAdd: () => void                  // setForm({}); setEditKind(null); setEditId(null); setShow(true)
}
```

- [ ] **Step 1: Buat `src/pages/DashboardPage.tsx`** — pindahkan `case 'Dashboard'` (App.tsx 885–954) ke `export function DashboardPage(props: DashboardPageProps)`. `statCard` (App 849–855) dipindah sebagai fungsi lokal file ini. `CashFlowChart` tetap `lazy()` di dalam file page ini (batas lazy tidak berubah); `Suspense` ikut pindah. Ganti referensi: `setPage('Transaksi')` → `onNavigate('Transaksi')`; hitungan `X.length` sesuai props counts; `startEdit('transaction', id)` → `onEditTx(id)`; `removeItem('transaction', id)` → `onDeleteTx(id)`.

- [ ] **Step 2: Buat `src/pages/RkasPage.tsx`** — pindahkan `case 'RKAS'` (956–1020) ke `export function RkasPage(props: RkasPageProps)`. Ganti: `rkasSort.sorted` → `sort.sorted`, `rkasSort.th` → `sort.th`; tombol Tambah → `onAdd()`; `markBudgetReported` → `onToggleReported`; `startEdit('budget', b.id)` → `onEdit(b.id)`; `removeItem('budget', b.id)` → `onDelete(b.id)`. `SearchBox` memakai `query`/`onQuery`.

- [ ] **Step 3: Update `src/App.tsx`** — hapus kedua case JSX; `content()` merender `<DashboardPage ... />` dan `<RkasPage ... />` dengan props di atas. `statCard` dihapus dari App (sudah pindah).

- [ ] **Step 4: GATE** — expected hijau.

- [ ] **Step 5: Commit**

```
git add src/pages/DashboardPage.tsx src/pages/RkasPage.tsx src/App.tsx
git commit -m "refactor(task 4): DashboardPage + RkasPage ke src/pages/"
```

---

### Task 5: `TransaksiPage` dan `BkuPage`

**Files:**
- Create: `src/pages/TransaksiPage.tsx`, `src/pages/BkuPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `TxTable`, `SearchBox`, `PeriodFilter`, `Empty`, `SortResult`; `exportCsv`, `exportPdf`, `exportXlsx`, `PdfMeta`, `BkuRow`; `idr`, `today`.
- Produces:

```ts
export type TransaksiPageProps = {
  rows: Transaction[]                // filteredTx (untuk tabel + ekspor)
  year: number
  pdfMeta: PdfMeta
  query: string; onQuery: (v: string) => void
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  documents: DocumentItem[]
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onToggleReported: (id: string, reported: boolean) => void
  onAdd: () => void                  // setForm({ type: 'expense' }); ...; setShow(true)
}

export type BkuPageProps = {
  sort: SortResult<BkuRow>           // bkuSort
  year: number
  pdfMeta: PdfMeta
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  postedCount: number                // kondisi kosong (!posted.length)
  current: number                    // saldo akhir
}
```

- [ ] **Step 1: Buat `src/pages/TransaksiPage.tsx`** — pindahkan `case 'Transaksi'` (1022–1056). Impor `exportCsv/exportPdf/exportXlsx` langsung dari `../lib/exports` di dalam page; handler ekspor tetap memakai `rows` + `year` + `pdfMeta` seperti semula.

- [ ] **Step 2: Buat `src/pages/BkuPage.tsx`** — pindahkan `case 'BKU'` (1058–1102). Baris tabel dari `sort.sorted`; ekspor memakai baris yang sama seperti semula.

- [ ] **Step 3: Update `src/App.tsx`** — hapus kedua case; render komponen dengan props.

- [ ] **Step 4: GATE** — expected hijau.

- [ ] **Step 5: Commit**

```
git add src/pages/TransaksiPage.tsx src/pages/BkuPage.tsx src/App.tsx
git commit -m "refactor(task 5): TransaksiPage + BkuPage ke src/pages/"
```

---

### Task 6: `PencairanPage`, `InventarisPage`, `ArsipPage`

**Files:**
- Create: `src/pages/PencairanPage.tsx`, `src/pages/InventarisPage.tsx`, `src/pages/ArsipPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `SearchBox`, `PeriodFilter`, `Empty`, `SortResult`, `DocPicker` (tidak — DocPicker hanya di modal); `exportPdf`, `exportXlsx`, `PdfMeta`; `DISB_STATUSES` dari `../lib/constants`; `idr`.
- Produces:

```ts
export type PencairanPageProps = {
  rows: Disbursement[]               // filteredDisb (untuk ekspor — urutan tidak disort, sesuai perilaku kini)
  sort: SortResult<Disbursement>     // disbSort (untuk tabel)
  year: number; pdfMeta: PdfMeta
  query: string; onQuery: (v: string) => void
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  changedStages: Record<string, boolean>
  onAcknowledge: (d: Disbursement) => void          // acknowledgeStage
  onStatusChange: (id: string, status: string) => void  // setDisbStatus
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onAdd: () => void                  // setForm({ status: 'direncanakan' }); ...; setShow(true)
}

export type InventarisPageProps = {
  sort: SortResult<InventoryItem>    // invSort
  query: string; onQuery: (v: string) => void
  canEdit: boolean
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onAdd: () => void
}

export type ArsipPageProps = {
  documents: DocumentItem[]          // data.documents
  txThisYear: Transaction[]          // tx — opsi dropdown "Hubungkan ke transaksi"
  allTransactions: Transaction[]     // data.transactions — deteksi dokumen tertaut
  canEdit: boolean
  onUnlink: (txId: string, docId: string) => void   // unlinkDoc
  onLink: (docId: string, txId: string) => void     // linkDocToTx
  onDelete: (id: string) => void     // removeItem('document', id)
  onAdd: () => void
}
```

- [ ] **Step 1: Buat `src/pages/PencairanPage.tsx`** — pindahkan `case 'Pencairan'` (1104–1170). Dropdown status memakai `DISB_STATUSES` dari constants; kelas `stage-berubah` + `stage-flash` + tombol "tandai sudah dibaca" tetap persis.

- [ ] **Step 2: Buat `src/pages/InventarisPage.tsx`** — pindahkan `case 'Pengadaan & Inventaris'` (1172–1212).

- [ ] **Step 3: Buat `src/pages/ArsipPage.tsx`** — pindahkan `case 'Arsip Digital'` (1214–1268). `linked` dihitung dari `allTransactions`; dropdown dari `txThisYear`.

- [ ] **Step 4: Update `src/App.tsx`** — hapus ketiga case; render komponen dengan props.

- [ ] **Step 5: GATE** — expected hijau.

- [ ] **Step 6: Commit**

```
git add src/pages/PencairanPage.tsx src/pages/InventarisPage.tsx src/pages/ArsipPage.tsx src/App.tsx
git commit -m "refactor(task 6): PencairanPage + InventarisPage + ArsipPage ke src/pages/"
```

---

### Task 7: `LaporanPage`, `AuditTrailPage`, `PengaturanPage`

**Files:**
- Create: `src/pages/LaporanPage.tsx`, `src/pages/AuditTrailPage.tsx`, `src/pages/PengaturanPage.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes: `RampMeter`, `Empty`, `SearchBox`, `PeriodFilter`, `SortResult`; `exportCsv/exportPdf/exportXlsx`, `PdfMeta`; `rupiahInput`; `roles` dari `../lib/constants`; `AppSettings` dari `../lib/settings`; `firebaseConfigured` dari `../lib/firebase`.
- Produces:

```ts
export type LaporanPageProps = {
  budgets: BudgetItem[]              // budgetsThisYear
  unrealisasi: Transaction[]
  unrepSort: SortResult<Transaction>
  planned: number; received: number; spent: number; current: number
  year: number
  reportTitle: string                // settings.reportTitle
  pdfMeta: PdfMeta
  dateFrom?: string; dateTo?: string
  onDateFrom: (v?: string) => void; onDateTo: (v?: string) => void
  canEdit: boolean
  realizationOf: (budgetId: string) => number
  onToggleBudgetReported: (id: string, reported: boolean) => void
  onToggleTxReported: (id: string, reported: boolean) => void
}

export type AuditTrailPageProps = {
  sort: SortResult<AuditItem>        // auditSort
  query: string; onQuery: (v: string) => void
}

export type AppSettingsDraft = AppSettings & { openingBalance: number }

export type PengaturanPageProps = {
  draft: AppSettingsDraft
  onDraftField: <K extends keyof AppSettingsDraft>(key: K, value: AppSettingsDraft[K]) => void
  isDirty: boolean
  onSave: () => void                 // saveAllSettings
  onDiscard: () => void              // discardDraft
  onBackup: () => void               // backupData
  onRestore: (file?: File) => void   // restoreData
  counts: { budgets: number; transactions: number; disbursements: number; inventory: number; documents: number; audit: number }
  savedAt?: string                   // settings.savedAt
  appName: string                    // settings.appName
  isAuthenticated: boolean
  firebaseConfigured: boolean
  onResetData: () => void            // setData(blank) + localStorage.removeItem + toast
}
```

Catatan: `AppSettingsDraft` diekspor dari `PengaturanPage.tsx` ATAU didefinisikan di `src/lib/settings.ts` dan diimpor — eksekutor memilih; yang penting satu definisi, dipakai App dan page.

- [ ] **Step 1: Buat `src/pages/LaporanPage.tsx`** — pindahkan `case 'Laporan'` (1270–1370). `realisasiRows` dihitung di dalam page dari `budgets` + `realizationOf` (murni, hasil identik). `PeriodFilter` tetap dirender dù tidak memfilter konten (perilaku kini dipertahankan apa adanya).

- [ ] **Step 2: Buat `src/pages/AuditTrailPage.tsx`** — pindahkan `case 'Audit Trail'` (1372–1400). Label role memakai `roles` dari constants.

- [ ] **Step 3: Buat `src/pages/PengaturanPage.tsx`** — pindahkan `default` case / Pengaturan (1402–1503). Tombol Reset memanggil `onResetData()` (konfirmasi `confirm(...)` tetap di App atau page — pilih satu, konsisten dengan teks asli).

- [ ] **Step 4: Update `src/App.tsx`** — hapus ketiga case; render komponen dengan props. `content()` sekarang switch yang merender 10 komponen.

- [ ] **Step 5: GATE** — expected hijau.

- [ ] **Step 6: Commit**

```
git add src/pages/*.tsx src/App.tsx src/lib/settings.ts
git commit -m "refactor(task 7): LaporanPage + AuditTrailPage + PengaturanPage ke src/pages/"
```

---

### Task 8: `EntityModal` + shell final + dokumentasi + smoke test

**Files:**
- Create: `src/components/EntityModal.tsx`
- Modify: `src/App.tsx`, `PRODUCT.md`

**Interfaces:**
- Consumes: `Field`, `DocPicker` (Task 2); `DISB_STATUSES` (Task 1); `idr`, `today`, `rupiahInput` (tidak dipakai di modal — hanya idr/today); tipe entitas.
- Produces:

```ts
export type EntityModalProps = {
  page: Page
  title: string                      // addLabel
  editKind: EditKind | null
  editItem: BudgetItem | Transaction | Disbursement | InventoryItem | null
  form: Record<string, string>
  onField: (k: string, v: string) => void   // set
  selectedDocIds: string[]
  onToggleFormDoc: (id: string) => void     // toggleFormDoc
  budgets: BudgetItem[]               // budgetsThisYear
  documents: DocumentItem[]
  tx: Transaction[]                   // transaksi tahun berjalan
  onSaveEdit: () => void              // saveEdit
  onAddBudget: () => void             // addBudget
  onAddTransaction: () => void        // addTx
  onAddDisbursement: () => void       // addDisbursement
  onAddInventory: () => void          // addInventory
  onAddDocument: (file?: File) => void // addDocument
  onCancel: () => void                // cancelEdit
  onClose: () => void                 // setShow(false) + cancelEdit()
}
```

- [ ] **Step 1: Buat `src/components/EntityModal.tsx`** — pindahkan blok modal (App.tsx 1587–1759): backdrop + `.modal` + 5 varian form per `page`. Setiap tombol simpan memakai pola asli: `editKind === '<kind>' ? onSaveEdit : onAdd<Kind>`. `DocPicker` untuk lampiran transaksi. Arsip Digital memakai `onAddDocument(file)`.

- [ ] **Step 2: Update `src/App.tsx`** — `{show && <EntityModal ... />}` dengan props di atas; `onClose = () => { setShow(false); cancelEdit() }`. `addLabel`, `hasPrimaryAction`, `primaryAction`, FAB, toast, sidebar, topbar, bottom-nav tetap di App. Verifikasi App.tsx kini hanya berisi: state, effects, derivasi, CRUD, shell.

- [ ] **Step 3: Perbarui `PRODUCT.md`** — baris batasan "satu file `src/App.tsx` sebagai entry UI" menjadi: "`src/App.tsx` sebagai entry & pemilik state; halaman terpisah di `src/pages/`, komponen di `src/components/`, helper di `src/lib/`."

- [ ] **Step 4: GATE + inspeksi bundle** — GATE hijau; lalu `dir dist\assets` memastikan chunk `jspdf*`, `xlsx*`, `CashFlowChart*`, `icons*` masih terpisah dari `index-*.js` (Review Focus #2).

- [ ] **Step 5: Smoke test browser** — `cmd /c "npx vite --port 5173"` (background), lalu verifikasi sesuai pola ledger Task 3:
  1. Login + 10 halaman, 0 console error.
  2. **Sort bertahan:** urutkan BKU kolom Saldo → Dashboard → kembali BKU → masih terurut (Review Focus #1).
  3. **Alur edit:** edit transaksi → modal terbuka bernilai tersimpan → ubah nominal → simpan → nilai berubah + modal tertutup (Review Focus #3).
  4. Export PDF satu halaman → file terunduh.
  5. Filter tanggal Transaksi → baris menyusut → Reset → kembali penuh.
  6. **Drawer 390px:** buka drawer → Escape menutup → FAB tersembunyi saat drawer terbuka (Review Focus #4).
  7. Reload browser → data & settings masih ada (key localStorage utuh).
  Matikan dev server setelah selesai.

- [ ] **Step 6: Commit**

```
git add src/components/EntityModal.tsx src/App.tsx PRODUCT.md
git commit -m "refactor(task 8): EntityModal + shell final App.tsx + PRODUCT.md; App.tsx 1894 -> ~650 baris"
```

---

## Setelah task 8

- Catat hasil di `.superpowers/sdd/bpopp-laporan-features/progress.md` (Task 10: refactor, evidence: GATE + smoke).
- Review akhir seluruh branch (satu reviewer fresh) sebelum dinyatakan selesai.