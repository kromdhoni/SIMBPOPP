import type { Role } from '../types'

export const roles: Record<Role, string> = {
  admin: 'Administrator',
  operator: 'Operator',
  bendahara: 'Bendahara',
  kepala_sekolah: 'Kepala Sekolah',
}

/* Alur status pencairan — dipakai form modal dan dropdown cepat di tabel. */
export const DISB_STATUSES = ['direncanakan', 'diajukan', 'diproses', 'dicairkan', 'perlu tindak lanjut']