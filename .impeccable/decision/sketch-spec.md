# SIMBOPP YPM — Decision Round Sketch Spec

Read this fully before writing anything. You are producing ONE self-contained HTML file
that is a **first-viewport sketch** of the SIMBOPP YPM Dashboard under one visual direction.

## Hard rules (the decision page rejects violations)

- One file, self-contained. Inline `<style>`. **No JavaScript at all.**
- Nothing fetched from the network except Google Fonts (optional; if you use it, only
  `https://fonts.googleapis.com` + `https://fonts.gstatic.com`).
- **Under 200 lines total.**
- Canvas is exactly **1440 x 900**, `body { margin:0; width:1440px; height:900px; overflow:hidden; }`.
- No external images. No emoji. Use CSS/SVG inline only if needed (tiny inline SVG icons are fine, max a couple of dozen paths total).
- Write to the exact path given in your task. Create parent directories if needed.

## Product truth (do not invent features, do not invent claims)

SIMBOPP YPM — Sistem Administrasi BPOPP for SMK YPM 14 Sumobito, a vocational high school
in East Java. Internal school finance admin. Indonesian language. Formal, credible, calm.
10 sections: Dashboard, RKAS, Transaksi, BKU, Pencairan, Pengadaan & Inventaris, Arsip Digital,
Laporan, Audit Trail, Pengaturan.

This is a **working product screen**, not a poster, not a magazine, not a terminal, not a
newspaper. Standard web affordances only: a left navigation rail, a top bar, buttons, a table,
a progress meter. The direction's world enters ONLY through:
**type voice, palette, material feel, density, and exactly ONE signature move.**

## Locked craft constraint (applies to EVERY card)

The client explicitly chose **iOS Settings / iOS 16-17 craft** and **a deep maroon accent**.
So every card must be solid-surface, calm, high-craft: no glass, no neon, no gradients-as-decoration,
no terminal bezel, no ruled-paper-as-table, no costume of the world's own interface.
Corner radius 14-16px on cards, 10-12px on controls, soft layered shadows, hairline borders,
generous but tight spacing, SF-like / neutral-humanist type, tabular lining figures for money.
The world changes the *feel*, never the affordances.

The school logo is a green-and-gold circular BPOPP YPM seal. In every card it sits on a
**white rounded card** so the maroon never fights the logo's green.

## Dashboard content (use these EXACT values, real labels)

Left rail, top to bottom:
- Brand block: logo on a white rounded card (a green-gold circle placeholder is fine — draw a
  rounded square with a subtle two-tone fill and a small white inner ring, do not attempt the real seal)
  plus "SIMBOPP YPM" and small "SMK YPM 14 Sumobito".
- Nav items with small line icons: Dashboard, RKAS, Transaksi, BKU, Pencairan,
  Pengadaan & Inventaris, Arsip Digital, Laporan, Audit Trail, Pengaturan.
  Dashboard is the active one.
- Bottom: a small status dot + "DEMO MODE" and "v1.0".

Top bar:
- Left: title "Dashboard", subtitle "SMK YPM 14 Sumobito · Tahun Anggaran 2026".
- Right: a year select showing "2026", a user chip "Kromdhoni - Administrator / Administrator",
  and a logout icon button.

Content area:
- A row of 4 stat cards:
  1. "Anggaran RKAS" — **Rp 428.750.000** — "Rencana tahun 2026"
  2. "Dana Diterima" — **Rp 312.400.000** — "Transaksi penerimaan posted"
  3. "Pengeluaran" — **Rp 186.250.000** — "Transaksi pengeluaran posted"
  4. "Saldo Berjalan" — **Rp 126.150.000** — "Saldo awal + arus kas"
- Two-column row:
  - Left, wider: a panel titled "Arus Kas Bulanan" with subtitle "Penerimaan dan pengeluaran tahun 2026",
    containing a 12-month grouped bar chart (Jan–Des) with two series: Penerimaan and Pengeluaran.
    Real-ish values in millions:
    Penerimaan: 0, 150, 0, 0, 62.4, 0, 0, 0, 0, 100, 0, 0
    Pengeluaran: 12.5, 18.2, 9.4, 24.8, 16.3, 21.7, 13.9, 30.4, 11.2, 27.9, 0, 0
    Draw with divs, not a charting library.
  - Right: a panel titled "Ringkasan Realisasi" with subtitle "Penggunaan terhadap rencana RKAS",
    a big **43%** with label "Realisasi belanja", a horizontal progress meter, then 4 rows of
    label + value: "Total item RKAS" 27 · "Transaksi posted" 64 · "Dokumen tersimpan" 38 ·
    "Barang inventaris" 12.
- A full-width panel: "Transaksi Terbaru" with subtitle "Aktivitas keuangan tahun berjalan",
  a table with columns: Tanggal, Uraian, Kategori, Jenis, Nominal, Status.
  Rows (real-looking Indonesian school finance, exactly these):
  - 2026-11-28 · Belanja ATK dan bahan tulis · Operasional · Pengeluaran · Rp 8.450.000 · posted
  - 2026-11-24 · Uang kegiatan lomba kurikulum · Kegiatan · Pengeluaran · Rp 12.750.000 · posted
  - 2026-11-20 · Termin pencairan tahap II · Pencairan · Penerimaan · Rp 150.000.000 · posted
  - 2026-11-18 · Honorarium ekstrakurikuler · Kegiatan · Pengeluaran · Rp 6.200.000 · posted
  - 2026-11-15 · Perawatan laboratorium IPA · Sarana · Pengeluaran · Rp 4.875.000 · void
  - 2026-11-12 · Pengadaan laptop praktikum · Pengadaan · Pengeluaran · Rp 28.900.000 · posted
- A small inline notice strip at the very bottom edge (may be partially cropped):
  "Pengingat kepatuhan: sesuaikan komponen RKAS, format BKU, dan laporan dengan petunjuk teknis
  serta aplikasi resmi BPOPP Jawa Timur."

## Type and spacing

- Use a system/neutral stack: `-apple-system, "SF Pro Text", "Segoe UI", Inter, system-ui, sans-serif`.
  Google Fonts is allowed but optional; system stack is fine and renders fast.
- Money numerals: `font-variant-numeric: tabular-nums;` and right-align them.
- Real type scale, real hierarchy. Labels small and quiet, figures big and calm.
- One spacing rhythm throughout (use 4/8/12/16/20/24/32).

## Your card's direction (from your task prompt)

Implement it **fully committed**. The card's signature move must be visible in the first
viewport and unmistakably that card's. Keep everything else calm and professional — the
signature move is one strong idea, not a costume.

## Return

When the file is written, reply with: the absolute path written, the line count, and one
sentence naming where the signature move lands in the first viewport.
