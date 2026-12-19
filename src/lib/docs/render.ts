import type { DocBody } from './types'
import { idr } from '../format'

/* ==========================================================================
   FASE 4b — RENDERER DOKUMEN (tipis di atas builder DocBody).
   PDF: jspdf + autotable (dynamic import, pola exports.ts existing) — kop,
   judul, tabel, footer, blok tanda tangan, "Halaman X dari Y" (§6).
   XLSX: SheetJS aoa (dynamic import). XLSX tetap numerik untuk sel amountCols?
   TIDAK — untuk konsistensi dokumen, semua renderer memformat amountCols
   dengan idr(); sel non-amount apa adanya.
   ========================================================================== */

const fmt = (v: string | number, col: number, body: DocBody) =>
  typeof v === 'number' && body.amountCols?.includes(col) ? idr(v) : v

/** PDF dokumen resmi: kop → judul → tabel → footer → sig → halaman. */
export async function renderDocPdf(body: DocBody, fileName: string): Promise<void> {
  const { default: jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()

  // Kop (rata tengah; dinas = baris resmi lebih besar).
  let y = 14
  doc.setFont('helvetica', 'bold')
  body.kop.forEach((row, i) => {
    const text = row.filter(Boolean).join(' — ')
    doc.setFontSize(i === 0 ? 12 : 10)
    doc.text(text, pageW / 2, y, { align: 'center' })
    y += i === 0 ? 6 : 4.5
  })
  doc.setDrawColor(0)
  doc.setLineWidth(0.5)
  doc.line(14, y, pageW - 14, y)
  y += 6

  // Judul + subtitle.
  doc.setFontSize(12)
  doc.text(body.title, pageW / 2, y, { align: 'center', maxWidth: pageW - 28 })
  y += 6
  if (body.subtitle) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text(body.subtitle, pageW / 2, y, { align: 'center', maxWidth: pageW - 28 })
    y += 5
  }
  if (body.note) {
    doc.setFontSize(7.5)
    doc.text(doc.splitTextToSize('Catatan: ' + body.note, pageW - 28), 14, y)
    y += 4 * Math.ceil(doc.splitTextToSize('Catatan: ' + body.note, pageW - 28).length) + 2
  }

  // Tabel utama (amountCols diformat idr).
  autoTable(doc, {
    startY: y,
    head: [body.headers],
    body: body.rows.map(r => r.map((c, i) => fmt(c, i, body))),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.6 },
    headStyles: { fillColor: [110, 17, 34], textColor: 255, fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  })
  // @ts-expect-error autotable menempelkan lastAutoTable pada doc
  y = (doc.lastAutoTable?.finalY ?? y) + 6

  // Footer rows (mis. SALDO BANK/KAS/TOTAL) — rata kanan sebagai tabel mini.
  if (body.footer?.length) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    body.footer.forEach(row => {
      doc.text(row.filter(Boolean).join(' : '), pageW - 14, y, { align: 'right' })
      y += 5
    })
    y += 2
  }

  // Blok tanda tangan.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  if (body.sig.lead) {
    doc.text(body.sig.lead, 14, y)
    y += 5
  }
  const colW = (pageW - 28) / body.sig.columns.length
  body.sig.columns.forEach((c, i) => {
    const x = 14 + i * colW
    doc.text(c.role, x, y, { maxWidth: colW - 2 })
    doc.text('( ' + body.sig.dateLabel + ' )', x, y + 5)
    // garis nama: terisi dari snapshot, kosong = garis tanda tangan
    doc.text(c.name || '_________________________', x, y + 22, { maxWidth: colW - 2 })
    if (c.nip) doc.text('NIP. ' + c.nip, x, y + 27, { maxWidth: colW - 2 })
  })
  y += 32
  doc.text(body.sig.place + ', ' + body.sig.dateLabel, pageW - 14, y - 26, { align: 'right' })

  // Nomor halaman (§6): "Halaman X dari Y".
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setFontSize(7)
    doc.text('Halaman ' + p + ' dari ' + pages, pageW - 14, doc.internal.pageSize.getHeight() - 8, { align: 'right' })
  }
  doc.save(fileName + '.pdf')
}

/** XLSX dokumen: baris kop → judul → header → rows (amountCols idr) → footer → sig. */
export async function renderDocXlsx(body: DocBody, fileName: string): Promise<void> {
  const XLSX = await import('xlsx')
  const aoa: (string | number)[][] = []
  body.kop.forEach(row => aoa.push(row))
  aoa.push([body.title])
  if (body.subtitle) aoa.push([body.subtitle])
  if (body.note) aoa.push(['Catatan: ' + body.note])
  aoa.push([])
  aoa.push(body.headers)
  body.rows.forEach(r => aoa.push(r.map((c, i) => fmt(c, i, body))))
  if (body.footer?.length) {
    aoa.push([])
    body.footer.forEach(row => aoa.push(row))
  }
  aoa.push([])
  if (body.sig.lead) aoa.push([body.sig.lead])
  aoa.push([body.sig.place + ', ' + body.sig.dateLabel])
  body.sig.columns.forEach((c, i) => {
    aoa[i] = aoa[i] || []
    aoa[i][i * 2] = c.role
    aoa[i][i * 2 + 1] = c.name || ''
    if (c.nip) aoa[i].push('NIP. ' + c.nip)
  })
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  XLSX.utils.book_append_sheet(wb, ws, 'Dokumen'.slice(0, 31))
  XLSX.writeFile(wb, fileName + '.xlsx')
}