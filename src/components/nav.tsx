import {
  LayoutDashboard, Wallet, BookOpen, Receipt, Package, FolderOpen, FileBarChart, History,
  Settings, ArrowDownToLine, Database, FileSignature, ClipboardCheck, ShieldAlert,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Page } from '../types'

export const nav: { name: Page; icon: LucideIcon }[] = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'RKAS', icon: BookOpen },
  { name: 'Transaksi', icon: Receipt },
  { name: 'Kuitansi', icon: FileSignature },
  { name: 'RPK & BAPK', icon: ClipboardCheck },
  { name: 'BKU', icon: Wallet },
  { name: 'Anomali', icon: ShieldAlert },
  { name: 'Pencairan', icon: ArrowDownToLine },
  { name: 'Pengadaan & Inventaris', icon: Package },
  { name: 'Arsip Digital', icon: FolderOpen },
  { name: 'Laporan', icon: FileBarChart },
  { name: 'Audit Trail', icon: History },
  { name: 'Pengaturan', icon: Settings },
  { name: 'Master Data', icon: Database },
]

export const bottomNav: { name: Page; icon: LucideIcon }[] = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Transaksi', icon: Receipt },
  { name: 'BKU', icon: Wallet },
  { name: 'Laporan', icon: FileBarChart },
]