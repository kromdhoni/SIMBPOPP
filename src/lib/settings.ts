import type { Role } from '../types'

export type AppSettings = {
  appName: string
  schoolName: string
  reportTitle: string
  headmaster: string
  treasurer: string
  operatorName: string
  role: Role
  year: number
  reduceMotion: boolean
  savedAt?: string
}

export const defaultSettings: AppSettings = {
  appName: 'SIMBOPP YPM',
  schoolName: 'SMK YPM 14 Sumobito',
  reportTitle: 'Laporan Realisasi BPOPP',
  headmaster: '',
  treasurer: '',
  operatorName: '',
  role: 'operator',
  year: new Date().getFullYear(),
  reduceMotion: false,
}

export const SETTINGS_KEY = 'simbopp-ypm-settings-v1'

export const loadSettings = (): AppSettings => {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return defaultSettings
    return { ...defaultSettings, ...JSON.parse(raw) }
  } catch {
    return defaultSettings
  }
}

export const saveSettings = (s: AppSettings) => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    /* penyimpanan penuh atau diblokir — biarkan aplikasi tetap berjalan */
  }
}
