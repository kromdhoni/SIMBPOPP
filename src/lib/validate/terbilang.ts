/* ==========================================================================
   FASE 5 — PARSER TERBILANG (kebalikan numberToWords, untuk R3).
   Memparse "dua ratus tiga puluh enam juta ..." → 236732832.
   Token asing di-skip dengan aman; hasil selalu angka (tidak pernah NaN).
   ========================================================================== */

const UNIT: Record<string, number> = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9 }
const SPECIAL: Record<string, number> = { sepuluh: 10, sebelas: 11 }
const SCALES: Record<string, number> = { ribu: 1e3, juta: 1e6, miliar: 1e9, triliun: 1e12 }

/** Baca nilai < 1000 dari tokens mulai indeks i → [nilai, indeks berikutnya]. */
function readBelow1000(tokens: string[], i: number): [number, number] {
  let num = 0
  const n = tokens.length
  // ratusan: "X ratus" (dua token) — "seratus" sudah dinormalkan jadi "satu ratus"
  if (i + 1 < n && tokens[i + 1] === 'ratus' && UNIT[tokens[i]] !== undefined) {
    num += UNIT[tokens[i]] * 100
    i += 2
  }
  if (i < n) {
    if (SPECIAL[tokens[i]] !== undefined) {
      num += SPECIAL[tokens[i]]
      i++
    } else if (i + 1 < n && tokens[i + 1] === 'belas' && UNIT[tokens[i]] !== undefined) {
      num += 10 + UNIT[tokens[i]] // "X belas" = 11..19
      i += 2
    } else if (i + 1 < n && tokens[i + 1] === 'puluh' && UNIT[tokens[i]] !== undefined) {
      num += UNIT[tokens[i]] * 10
      i += 2
      if (i < n && UNIT[tokens[i]] !== undefined) { num += UNIT[tokens[i]]; i++ }
    } else if (UNIT[tokens[i]] !== undefined) {
      num += UNIT[tokens[i]]
      i++
    }
  }
  return [num, i]
}

/**
 * Parse terbilang Indonesia → angka. Tidak mengenal "seratus"/"seribu" sebagai
 * token tunggal (dinormalkan lebih dulu). Token tak dikenal di-skip.
 * Contoh: parseTerbilang(rupiahTerbilang(236732832)) === 236732832.
 */
export function parseTerbilang(input: string): number {
  const s = String(input ?? '').trim().toLowerCase()
  if (s === '' || s === 'nol') return 0
  // normalisasi bentuk single-word "seratus"/"seribu" → "satu ratus"/"satu ribu"
  const tokens = s.replace(/\bseratus\b/g, 'satu ratus').replace(/\bseribu\b/g, 'satu ribu').split(/\s+/).filter(Boolean)
  let result = 0
  let current = 0
  let i = 0
  while (i < tokens.length) {
    const w = tokens[i]
    if (SCALES[w] !== undefined) {
      const seg = current === 0 ? 1 : current
      result += seg * SCALES[w]
      current = 0
      i++
    } else {
      const [v, ni] = readBelow1000(tokens, i)
      if (ni === i) i++ // token asing — lewati dengan aman
      else { current += v; i = ni }
    }
  }
  return result + current
}