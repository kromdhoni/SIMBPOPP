# Design: Refactor `src/App.tsx` — Modularisasi tanpa perubahan perilaku

- **Tanggal:** 2026-12-18
- **Status:** draft, menunggu persetujuan
- **Pendekatan terpilih:** A — props eksplisit (dipilih user, 2026-12-18)

## Intent dan mengapa

`src/App.tsx` saat ini 1.893 baris berisi semuanya: 10 halaman, 5 form modal, seluruh
CRUD, derivasi data, sort, shell UI (sidebar/topbar/bottom-nav/FAB/toast). Ledger SDD
Task 1 membuktikan risiko pola ini: 10 root-cause bug menumpuk di satu file sebelum
terdeteksi. Goal: keterawatatan untuk pengembangan fitur lanjutan (termasuk migrasi
Firestore sync) **tanpa mengubah perilaku sama sekali**.

## Goals

1. Pecah `App.tsx` menjadi modul fokus: helper murni, komponen UI leaf, komponen
   halaman, form modal, dan shell.
2. `App.tsx` tetap **pemilik tunggal state dan mutasi** (useState, CRUD, derivasi,
   effects) — target ± 600–700 baris.
3. Nol perubahan perilaku: UI identik, alur identik, bentuk data identik, key
   localStorage identik — termasuk **posisi sort tabel yang bertahan lintas
   navigasi halaman** (lihat keputusan struktur #1).
4. Tiap langkah tervalidasi (`tsc -b`, `vitest run`, `vite build`) dan di-commit
   terpisah (git tersedia sejak `a1ae303`), sehingga regresi mudah dilacak/di-rollback.
5. Perbarui batasan teknis di `PRODUCT.md` yang menyebut "satu file `src/App.tsx`
   sebagai entry UI" agar dokumentasi tidak lagi bohong.

## Non-goals

- Tidak ada fitur baru, perubahan UI/CSS, perubahan istilah pengguna, atau perubahan
  skema data.
- Tidak menambah library state management atau lapisan context baru.
- Tidak menambah dependensi.
- Tidak mengubah batas lazy-loading (CashFlowChart/recharts, jspdf, xlsx tetap dinamis).

## Anti-goals

- Jangan "memperbaiki" logika sambil memindahkan (tanpa refactor algoritmik/nama/struktur
  tambahan di luar yang diperlukan untuk ekstraksi).
- Jangan mengubah urutan efek samping atau perilaku hook.
- Jangan menyentuh `firestore.rules`, `storage.rules`, atau konfigurasi deploy.

## Constraints

- React 19 + Vite 6 + TypeScript; pertahankan gaya kode eksisting (padat, komentar
  Indonesia, JSX multi-baris).
- Key localStorage harus tetap: `simbopp-ypm-data-v1`, `simbopp-ypm-settings-v1`,
  `simbopp-ypm-seen-stages-v1`.
- Gerbang verifikasi per langkah: `npx tsc -b --pretty false` exit 0,
  `npx vitest run` 18/18 hijau, `npm run build` sukses (warning chunk-size yang ada
  sejak sebelumnya dianggap non-blocking, sesuai ledger Task 3).
- Catatan lingkungan mesin ini: `npx`/`npm`/`git` dijalankan lewat `cmd /c` atau PATH
  disegarkan dulu di tiap sesi shell PowerShell (execution policy memblokir `.ps1`);
  git baru tersedia sejak 2026-12-18.

## Approaches

- **A. Props eksplisit (dipilih).** Helper murni → `src/lib/`; komponen leaf →
  `src/components/`; 10 halaman → `src/pages/*.tsx` dengan props eksplisit;
  `App.tsx` tetap pemilik state + shell. Trade-off: daftar props per halaman panjang,
  tapi eksplisit, type-safe, dan pemindahannya murni mekanis — risiko regresi terkecil.
- **B. Context `useAppState`.** Ditolak: menambah lapisan abstraksi dan permukaan
  re-render tanpa diminta; perubahan lebih besar dari kebutuhan.
- **C. Ekstraksi minimal.** Ditolak: `App.tsx` tetap ± 1.250 baris; masalah utama
  (monolit) belum selesai.

## Struktur target

```
src/
  App.tsx                  # state, CRUD, derivasi, effects, shell, wiring modal (± 650 baris)
  types.ts                 # + tipe Page dan EditKind (pindah dari App.tsx)
  lib/
    exports.ts             # exportPdf, exportXlsx, exportCsv, dateInRange, PdfMeta, BURGUNDY_RGB
    seenStages.ts          # SEEN_KEY, loadSeen, saveSeen
    format.ts              # tidak berubah
    store.ts               # tidak berubah
    settings.ts            # tidak berubah
    firebase.ts            # tidak berubah
  components/
    ui.tsx                 # Field, Empty, PeriodFilter, SearchBox, useSortable, DocPicker,
                           # RampMeter, RAMP_STEPS, rampFill
    LoginScreen.tsx        # dipindah apa adanya
    TxTable.tsx            # TxTable + FocusRail
    EntityModal.tsx        # 5 varian form modal (RKAS/Transaksi/Pencairan/Inventaris/Arsip)
    CashFlowChart.tsx      # tidak berubah
  pages/
    DashboardPage.tsx  RkasPage.tsx  TransaksiPage.tsx  BkuPage.tsx  PencairanPage.tsx
    InventarisPage.tsx  ArsipPage.tsx  LaporanPage.tsx  AuditTrailPage.tsx  PengaturanPage.tsx
```

Keputusan struktur (call dari penulis design, builder boleh menyesuaikan detail):

1. **Hook sort tetap di App.** `rkasSort`, `bkuSort`, `disbSort`, `invSort`,
   `unrepSort`, `auditSort` tetap dipanggil di `App()`; hasil `{ sorted, th }`
   diteruskan sebagai props ke komponen halaman. Alasan: hari ini posisi sort
   bertahan lintas navigasi (hook hidup di App); memindahkannya ke komponen halaman
   yang unmount saat pindah menu akan me-reset sort — itu regresi perilaku, dan
   smoke test standar tidak menangkapnya. Keputusan ini dikonfirmasi user 2026-12-18
   setelah builder check. Catatan: sort internal `TxTable` (halaman Transaksi &
   Dashboard) memang sudah reset saat navigasi sejak awal — biarkan apa adanya;
   bukan regresi yang ditambahkan refactor ini.
2. **`content()` switch diganti pemetaan page → komponen.** App merender
   `<RkasPage ...props />` sesuai `page`; props = nilai turunan + callback yang sudah
   ada di App. Bentuk props final adalah keputusan builder, selamanya eksplisit dan
   bertipe.
3. **`EntityModal` menerima props form yang sudah ada**: `page`, `editKind`,
   `editItem`, `form`, `set`, `selectedDocIds`, `toggleFormDoc`, `budgetsThisYear`,
   `documents`, `tx`, dan handler add/save/cancel. JSX field dipindah apa adanya.
4. **`bkuRows()`** dipindah bersama logika BKU: tetap dihitung di App (butuh
   `posted`, `dateFrom/dateTo`) lalu diratakkan sebagai prop, ATAU dipindah ke lib
   sebagai fungsi murni `buildBkuRows(openingBalance, postedTx, from, to)` — builder
   memilih; yang penting hasil identik.
5. **`nav` dan `bottomNav`** (array ikon) pindah ke `src/components/nav.tsx` bersama
   tipe `Page`/`EditKind` yang sudah ada di `types.ts`, atau tetap di App — builder
   memilih; keduanya data statis tanpa state.

## Urutan eksekusi (tiap langkah = 1 commit, terverifikasi)

1. `types.ts` + `lib/exports.ts` + `lib/seenStages.ts` (pindah murni, App mengimpor).
2. `components/ui.tsx` (Field, Empty, PeriodFilter, SearchBox, useSortable, DocPicker,
   RampMeter + konstanta ramp).
3. `components/LoginScreen.tsx` + `components/TxTable.tsx` (TxTable + FocusRail).
4. Halaman satu per satu: Dashboard → RKAS → Transaksi → BKU → Pencairan → Inventaris
   → Arsip → Laporan → Audit Trail → Pengaturan (boleh digabung 2–3 per commit).
5. `components/EntityModal.tsx` (form modal).
6. Final: App.tsx tinggal shell; perbarui batasan `PRODUCT.md`; verifikasi penuh
   (tsc + vitest + build) + smoke test browser (10 halaman, 0 console error, satu alur
   edit transaksi utuh) sesuai budaya verifikasi ledger.

## Verifikasi & rollback

- Per langkah: `npx tsc -b --pretty false` (exit 0) → `npx vitest run` (18 lulus) →
  `npm run build` (sukses). Commit message menyebut langkah ke-N.
- Regresi di langkah mana pun: `git revert` commit terakhir, perbaiki, ulang.
- Smoke test final mengikuti pola Task 3 ledger: 10 halaman + login, 0 console error,
  edit transaksi (modal → nominal → save), export PDF, filter tanggal, **serta uji
  ketahanan sort: urutkan BKU kolom Saldo → pindah ke Dashboard → kembali ke BKU →
  posisi sort masih bertahan**.

## Yang diserahkan ke builder

- Signature props per halaman (selama eksplisit + bertipe + perilaku identik).
- Apakah `ui.tsx` satu file atau dipecah (usulan: satu file, semuanya kecil).
- Penempatan `nav`/`bottomNav` dan pemetaan `content()` (lihat keputusan struktur #2, #5).
- Detail impor dan urutan deklarasi.