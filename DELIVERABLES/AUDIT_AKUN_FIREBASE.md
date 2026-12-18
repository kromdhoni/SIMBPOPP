# Panduan Audit Akun Firebase — SIMBOPP YPM

Tujuan: memastikan proyek Firebase `simbpopp-ypm` (yang menampilkan aplikasi live
https://simbpopp-ypm.web.app) hanya memiliki akun yang sah, dan permukaan serang
seminim mungkin. Kerjakan berurutan; semua langkah Console dilakukan di
https://console.firebase.google.com → proyek **simbpopp-ypm**.

## Langkah 0 — Login CLI (sekali saja)

```powershell
cd "C:\Users\kromdhoni\Documents\. AI\SIMBPOPP YPM"
npx firebase login
```

Ikuti proses di browser. Verifikasi dengan `npx firebase login:list`.

## Langkah 1 — Daftar semua akun yang ada

Cara CLI (mengunduh CSV):

```powershell
npx firebase auth:export users-audit.csv
```

Cara Console: **Authentication → Users**. Catat: email, metode login, tanggal dibuat.

Yang dicari:

- [ ] `operator@sekolah.id` dan `bendahara@sekolah.id` (kredensial uji `password123`
      yang tercatat di SUPERRPOWERS_SETUP_STATUS.md dan DELIVERABLES/README_FIRST_RUN.md).
      Jika ada → **hapus** (Console: titik tiga → *Remove user*; atau via Admin SDK).
      Jika tidak ada → tidak ada yang perlu dihapus; dokumentasi saja yang misleading.
- [ ] Akun lain yang tidak dikenal → hapus atau konfirmasi pemiliknya.
- [ ] Akun `kromdhoni10@gmail.com` (admin) → pertahankan; pastikan email terverifikasi.

> Catatan: `firebase auth:export` hanya bisa diekspor jika akun CLI punya izin;
> jika gagal, gunakan Console sebagai sumber kebenaran.

## Langkah 2 — Putuskan kebijakan pendaftaran (register)

Fakta dari kode (`src/context/AuthContext.tsx`): tombol register di aplikasi memanggil
`createUserWithEmailAndPassword` — **siapa pun yang membuka URL live dapat membuat akun**
selama form register tampil.

Kondisi saat ini masih relatif aman karena:

1. Data aplikasi ada di localStorage per-browser, bukan di cloud — akun asing tidak
   bisa membaca data sekolah.
2. `firestore.rules` menolak akses data bagi user tanpa dokumen `users/{uid}` yang valid
   (dokumen hanya bisa dibuat admin).

Risiko yang tersisa: spam pembuatan akun (abuse), dan menjadi bom waktu ketika sinkronisasi
Firestore diaktifkan nanti.

Pilih satu:

- **Opsi A (disarankan untuk sekarang): hapus form register dari UI live.** Akun dibuat
  lewat proses admin (Console → Authentication → Add user, atau skrip Admin SDK), lalu
  dokumen `users/{uid}` diisi `schoolId: "smk-ypm14-sumobito"` dan role yang disetujui
  (sesuai README langkah 6).
- **Opsi B: pertahankan register dengan gerbang peran.** Setelah `register()` sukses,
  aplikasi langsung cek dokumen `users/{uid}`; jika tidak ada, `signOut()` + pesan
  "Akun menunggu persetujuan admin". (Perlu perubahan kode.)
- **Opsi C: biarkan apa adanya** — acceptable hanya selama data masih localStorage.

## Langkah 3 — Periksa konfigurasi Authentication

Console → **Authentication → Sign-in method**:

- [ ] Email/Password: aktif (dibutuhkan aplikasi).
- [ ] Google: aktif hanya jika memang dipakai (kode menyebut signInWithGoogle di
      dokumentasi setup — cek apakah UI benar-benar memamerkan tombol Google).
- [ ] Provider lain (Phone, Anonymous, dll.): **matikan** jika tidak dipakai.

Console → **Authentication → Settings → Authorized domains**:

- [ ] Hanya `simbpopp-ypm.web.app` (dan domain sekolah lain yang resmi). `localhost`
      ditambahkan otomatis untuk pengembangan.

## Langkah 4 — Pastikan rules yang live = rules di repo

```powershell
npx firebase deploy --only firestore:rules,storage --dry-run
```

Bandingkan output dengan `firestore.rules` dan `storage.rules` di repo. Jika berbeda,
deploy:

```powershell
npx firebase deploy --only firestore:rules,firestore:indexes,storage
```

Catatan: rules saat ini adalah baseline, belum diaudit ahli (lihat README). Jangan
anggap rules = keamanan final; uji dengan Firebase Emulator Suite sebelum data riil.

## Langkah 5 — Cek Firestore & Storage (bila sudah dibuat)

Console → **Firestore Database**:

- [ ] Collection `users` berisi dokumen per akun dengan `schoolId` dan `role` benar.
- [ ] Tidak ada collection data transaksi yang terisi oleh akun uji.

Console → **Storage**:

- [ ] Struktur path mengikuti `schools/{schoolId}/...` sesuai storage.rules.

## Langkah 6 — Hardening opsional (untuk nanti)

- [ ] Firebase **App Check** (mengurangi abuse dari klien selain aplikasi resmi).
- [ ] Password policy: minta minimal 8 karakter + cek kebocoran (Firebase punya
      "Password leak detection" di Authentication → Settings).
- [ ] Budget alert di halaman Billing (proyek Spark gratis, tapi alert mencegah kejutan).
- [ ] Hapus kredensial uji dari dokumentasi (SUPERRPOWERS_SETUP_STATUS.md,
      DELIVERABLES/README_FIRST_RUN.md) setelah akunnya pasti dihapus.

## Selesai — catat hasilnya

Tambahkan baris baru di `.superpowers/sdd/bpopp-laporan-features/progress.md` (atau
commit message) berisi: tanggal audit, jumlah akun sebelum/sesudah, opsi register yang
dipilih, dan status deploy rules.