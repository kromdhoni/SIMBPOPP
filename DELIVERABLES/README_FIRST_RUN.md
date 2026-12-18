# SIMBPOPP YPM - First Run Guide

## Welcome to SIMBPOPP YPM! 🎉

This guide will help you get started with your SIMBPOPP YPM application.

## 🚀 Quick Start

### 1. Access the Application
**URL:** http://localhost:5173

### 2. Choose Your Mode

#### **Demo Mode** (Recommended for first use)
- No setup required
- Data stored in your browser's localStorage
- Perfect for testing and demos
- Works immediately

#### **Firebase Cloud Mode**
- Requires Firebase project configuration
- Multi-user synchronization
- Cloud database and storage
- Set up when ready

## 🔐 Authentication

### First Time Login:
1. Visit http://localhost:5173 (atau live: https://simbpopp-ypm.web.app)
2. You'll see the login screen
3. **Tidak ada pendaftaran mandiri di aplikasi** — akun dibuat oleh admin sekolah:
   Firebase Console → proyek `simbpopp-ypm` → Authentication → Users → **Add user**
   (email + kata sandi kuat), lalu pastikan dokumen `users/{uid}` berisi
   `schoolId: "smk-ypm14-sumobito"` dan role yang disetujui. Panduan lengkap:
   `DELIVERABLES/AUDIT_AKUN_FIREBASE.md`.
4. Login dengan akun yang diberikan admin

> ⚠️ Catatan historis (diverifikasi 2026-12-19): kredensial uji yang dulu tercantum
> di dokumen ini (`operator@sekolah.id`, `bendahara@sekolah.id`, `password123`)
> **tidak ada** di proyek Firebase live — sudah dihapus dari panduan agar tidak
> menyesatkan. Tombol login Google juga tidak tersedia di layar login saat ini.

### After Login:
- You'll be redirected to your dashboard based on role
- Navigation menu will show your available pages
- Data will persist in your browser

## 📱 Navigation

### Top Bar:
- **School Logo:** SIMBOPP YPM - SMK YPM 14 Sumobito
- **Year Selector:** Change active academic year
- **User Profile:** Shows your name and role
- **Menu Button:** Toggle sidebar on mobile

### Sidebar Navigation (10 Pages):
1. **Dashboard** - Overview with stats and charts
2. **RKAS** - Rencana Kegiatan dan Anggaran Sekolah
3. **Transaksi** - Financial transactions
4. **BKU** - Buku Kas Umum (General Ledger)
5. **Pencairan** - Monitoring pencairan dana
6. **Pengadaan & Inventaris** - Inventory management
7. **Arsip Digital** - Document archive
8. **Laporan** - Internal reports
9. **Audit Trail** - Activity history
10. **Pengaturan** - Settings and data management

## 🌟 Key Features

### Dashboard
- Summary stats (Anggaran, Penerimaan, Pengeluaran, Saldo)
- Monthly cash flow chart (Bar chart)
- Realisasi RKAS progress bar
- Quick stats card grid

### RKAS Management
- Add/edit RKAS items (kegiatan/barang)
- Set volume, unit, and harga satuan
- Status tracking (active/draft/archived)
- Code auto-generation (RKAS-001, RKAS-002, etc.)

### Transactions
- Add income/expense transactions
- Search by uraian, kategori, vendor
- CSV export
- Void transactions with reason
- Filter by year

### Inventory
- Barang daftar (list of items)
- Kode, nama, spesifikasi tracking
- Nilai perolehan (acquisition value)
- Lokasi and penanggung jawab (person responsible)
- Kondisi (condition) tracking

### Documents (Arsip Digital)
- Upload PDF, JPG, PNG (max 10MB)
- Demo mode: stores as data URLs in browser
- Production: Firebase Storage
- Display with download links

### Reports
- Internal summary reports
- Realisasi per komponen (per component realization)
- CSV export for transactions
- Balance visualization

### Audit Trail
- Complete history of all operations
- Shows: waktu, pengguna, role, aksi, entitas, detail
- Append-only UI (read-only history)
- Useful for compliance and tracking

### Settings
- Change active tahun anggaran (academic year)
- Update saldo awal tahun (opening balance)
- Simulasi role (role simulation)
- Reset data demo (clear localStorage)
- View Firebase config status

## 💡 Tips & Best Practices

### Demo Mode:
- **Jangan memasukkan data keuangan riil** (Don't enter real financial data)
- Data only persists in current browser
- Reset anytime using "Hapus seluruh data demo" button
- Role switching is for UI display, not security

### Data Management:
- **Export CSV** regularly for backup
- **Audit Trail** shows all changes with timestamps
- **Role simulation** helps test different user perspectives
- **Year selector** changes the active academic year

### Firebase Preparation (When Ready):
1. Buat proyek Firebase di Firebase Console
2. Aktifkan Authentication > Email/Password
3. Buat Cloud Firestore database
4. Set up Security Rules
5. Copy config ke `.env` file
6. Deploy rules: `firebase deploy --only firestore:rules,firestore:indexes,storage`

## ❓ Need Help?

### Common Issues:

**Q: Lupa password?** 
- Layar login aplikasi TIDAK punya fitur "Lupa sandi" (dulu dijanjikan dokumen ini, tidak pernah dibangun).
- Solusi: admin sekolah reset lewat Firebase Console → Authentication → Users → pilih user → reset password; atau skrip Admin SDK (`sendPasswordResetEmail`).

**Q: Data tidak muncul?**
- Cek tahun anggaran di Settings
- Pastikan login sebagai role yang tepat
- Cek Audit Trail untuk history perubahan

**Q: Aplikasi lambat?**
- Demo mode menggunakan localStorage browser
- Buka tab lain bisa mempengaruhi performa
- Build production: `npm run build` untuk performa lebih baik

**Q: Ingin pindah ke Firebase?**
- Lihat panduan "Firebase Cloud Mode" di atas
- Konfigurasikan `.env` dengan proyek sekolah
- Deploy dan test

## 📞 Support

**Project:** SIMBPOPP YPM  
**Untuk:** SMK YPM 14 Sumobito  
**Versi:** 1.0  
**Dibuat:** Desember 2026  

**Untuk pertanyaan atau masalah:** 
- Cek dokumentasi ini pertama kali
- Cek Console browser untuk error messages
- Gunakan fitur Reset data jika perlu

---
**Selamat menikmati SIMBPOPP YPM!** 🎓✨

*APLIKASI BUKAN PENGGANTI APLIKASI RESMI BPOPP PEMERINTAH PROVINSI JAWA TIMUR*
*Ini adalah aplikasi administrasi internal untuk SMK YPM 14 Sumobito.*