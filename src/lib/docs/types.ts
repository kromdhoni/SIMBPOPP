/* ==========================================================================
   FASE 4b — BENTUK DATA DOKUMEN BERSAMA (DocBody).
   Builder murni menghasilkan DocBody; renderer tipis (render.ts) mengubahnya
   menjadi PDF (jspdf+autotable) / XLSX (SheetJS) / DOCX (package docx, lazy).
   Struktur §6 design doc: kop → judul → tabel → footer → blok tanda tangan,
   nomor halaman "Halaman X dari Y" ditambahkan renderer.
   ========================================================================== */

/** Varian audience (§6): internal sekolah (pengarsipan) vs pelaporan dinas (kop resmi). */
export type Audience = 'internal' | 'dinas'

export type DocSigColumn = { role: string; name?: string; nip?: string; space?: number }

export type DocSigBlock = {
  place: string          // mis. "Jombang"
  dateLabel: string      // mis. "___________" atau tanggal
  lead?: string          // mis. "Telah Di Verifikasi Dan Di Sahkan Oleh:"
  columns: DocSigColumn[]
}

export type DocBody = {
  kop: string[][]              // baris kop (sel per baris; '' = sel kosong)
  title: string                // judul dokumen (kapital)
  subtitle?: string
  fields?: { label: string; value: string }[]  // bagian label/nilai di atas tabel (form kuitansi)
  headers: string[]
  rows: (string | number)[][]  // sel angka = nilai mentah (XLSX tetap numerik); renderer memformat via amountCols
  amountCols?: number[]        // indeks kolom uang yang diformat idr() oleh renderer
  footer?: string[][]          // baris footer (mis. SALDO BANK/KAS/TOTAL)
  sig: DocSigBlock
  note?: string                // catatan provenans (mis. snapshot penand tangan kosong)
}