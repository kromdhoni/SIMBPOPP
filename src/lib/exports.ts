import type { Transaction } from '../types'
import { today } from './format'

/* ==========================================================================
   PENCATATAN & EKSPOR
   jsPDF dan XLSX dimuat secara dinamis (lazy) hanya ketika tombol export
   ditekan — sehingga halaman tetap ringan saat dibuka.
   ========================================================================== */

export type PdfMeta = { schoolName?: string; appName?: string; signatories?: string[] }

export const BURGUNDY_RGB: [number, number, number] = [110, 17, 34]

export const exportPdf = async (
  title: string, headers: string[], rows: any[][], fileName: string, meta?: PdfMeta,
) => {
  const { default: jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  doc.setFontSize(16)
  doc.text(title, 14, 15)
  doc.setFontSize(9)
  doc.text((meta?.appName || 'SIMBOPP YPM') + ' · ' + (meta?.schoolName || 'SMK YPM 14 Sumobito') + ' · ' + today(), 14, 22)
  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: BURGUNDY_RGB, textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 7, cellPadding: 3 },
    margin: { top: 28, bottom: meta?.signatories?.length ? 34 : 16 },
  })
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(7)
    doc.text('Halaman ' + i + ' dari ' + pages, pageW - 14, pageH - 6, { align: 'right' })
    if (meta?.signatories?.length) {
      doc.setFontSize(8)
      meta.signatories.forEach((line, idx) => {
        if (line) doc.text(line, 14, pageH - 22 + idx * 6)
      })
    }
  }
  doc.save(fileName + '.pdf')
}

export const exportXlsx = async (title: string, headers: string[], rows: any[][], fileName: string) => {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31))
  XLSX.writeFile(wb, fileName + '.xlsx')
}

export const exportCsv = (rows: any[], name: string) => {
  if (!rows.length) {
    alert('Tidak ada data untuk diekspor.')
    return
  }
  const cols = Object.keys(rows[0])
  const csv = [cols.join(';'), ...rows.map(r => cols.map(c => JSON.stringify(r[c] ?? '')).join(';'))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name + '.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export const dateInRange = (d: string, from?: string, to?: string) => {
  if (from && d < from) return false
  if (to && d > to) return false
  return true
}

/* ----- baris rekap BKU (dipindah dari App; murni, tanpa state) ----- */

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