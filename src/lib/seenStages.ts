/* ==========================================================================
   PENANDA STATUS PENCAIRAN YANG BERUBAH (raise dari GATE-BOARD)
   ========================================================================== */

export const SEEN_KEY = 'simbopp-ypm-seen-stages-v1'

export const loadSeen = (): Record<string, string> => {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') } catch { return {} }
}

export const saveSeen = (v: Record<string, string>) => {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(v)) } catch { /* abaikan */ }
}