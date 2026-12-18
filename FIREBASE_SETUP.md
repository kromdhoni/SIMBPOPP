# Panduan Firebase SIMBOPP YPM

## Lingkungan
Buat proyek Firebase sekolah terpisah. Gunakan akun institusi, aktifkan MFA, dan batasi administrator proyek.

## Environment
Salin `.env.example` menjadi `.env` dan isi konfigurasi Web App Firebase. Variabel VITE_* tersedia di browser; konfigurasi ini bukan secret. Jangan pernah memasukkan service account key ke frontend.

## Authentication
Aktifkan Email/Password. Hindari registrasi publik. Akun pengguna dibuat oleh admin yang berwenang. Setiap akun harus memiliki dokumen profil `/users/{uid}` yang memuat `schoolId`, `role`, `displayName`, `active`.

## Firestore
Deploy rules dan indexes setelah direview. Rules saat ini merupakan baseline dan perlu diperketat berdasarkan skema final. Uji akses setiap role menggunakan Emulator Suite. Transaksi posted sebaiknya immutable; gunakan backend/Cloud Functions untuk posting, reversal, nomor urut, dan audit log terpercaya.

## Storage
Simpan berkas di `schools/smk-ypm14-sumobito/{year}/{category}/{file}`. Pastikan metadata dokumen disimpan di Firestore. Jangan membuat bucket publik.

## Hosting
Setelah integrasi Firebase selesai, jalankan build dan `firebase deploy --only hosting`. Gunakan channel preview untuk uji internal terlebih dahulu.
