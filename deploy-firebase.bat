@echo off
REM ============================================
REM SIMBPOPP YPM - Firebase Hosting Deployment
REM ============================================
REM Skrip ini akan:
REM 1. Build aplikasi React (membuat folder dist)
REM 2. Deploy ke Firebase Hosting
REM
REM CARA PAKAI: Double-click file ini ATAU jalankan dari terminal:
REM   cd "D:\M A S T E R\. AI\SIMBPOPP YPM"
REM   deploy-firebase.bat
REM ============================================

echo.
echo ============================================
echo   SIMBPOPP YPM - DEPLOY KE FIREBASE
echo ============================================
echo.

cd /d "D:\M A S T E R\. AI\SIMBPOPP YPM"
if errorlevel 1 (
    echo ERROR: Tidak bisa masuk ke folder proyek.
    pause
    exit /b 1
)

echo [1/3] Memeriksa login Firebase...
call firebase projects:list >nul 2>&1
if errorlevel 1 (
    echo.
    echo Anda belum login ke Firebase CLI.
    echo Membuka browser untuk login...
    echo.
    call firebase login
    if errorlevel 1 (
        echo ERROR: Login Firebase gagal.
        pause
        exit /b 1
    )
)
echo OK - Firebase CLI siap.
echo.

echo [2/3] Build aplikasi (npm run build)...
echo Ini bisa memakan waktu 1-2 menit. Mohon tunggu...
echo.
call npm run build
if errorlevel 1 (
    echo.
    echo ERROR: Build gagal. Periksa pesan error di atas.
    pause
    exit /b 1
)

if not exist "dist" (
    echo ERROR: Folder dist tidak ditemukan setelah build.
    echo Build mungkin gagal secara diam-diam. Jalankan manual:
    echo   npx vite build
    pause
    exit /b 1
)
echo OK - Folder dist berhasil dibuat.
echo.

echo [3/3] Deploy ke Firebase Hosting...
echo.
call firebase use simbpopp-ypm
call firebase deploy --only hosting
if errorlevel 1 (
    echo.
    echo ERROR: Deploy gagal. Periksa pesan error di atas.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   DEPLOY BERHASIL!
echo ============================================
echo.
echo Aplikasi SIMBPOPP YPM sekarang online di:
echo   https://simbpopp-ypm.web.app
echo   https://simbpopp-ypm.firebaseapp.com
echo.
echo Buka URL di atas untuk mengakses aplikasi
echo dari perangkat mana pun.
echo.
pause