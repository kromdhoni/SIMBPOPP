export type Role = 'admin'|'operator'|'bendahara'|'kepala_sekolah'
export type TxType = 'income'|'expense'
export type TxStatus = 'draft'|'posted'|'void'
export interface BudgetItem { id:string; year:number; code:string; component:string; description:string; volume:number; unit:string; unitPrice:number; status:'draft'|'active'|'archived'; createdAt:string; reported?:boolean }
export interface Transaction { id:string; year:number; date:string; type:TxType; description:string; category:string; budgetId?:string; amount:number; method:string; vendor?:string; receiptNo?:string; status:TxStatus; createdAt:string; createdBy:string; reason?:string; documentIds?:string[]; reported?:boolean }
export interface Disbursement { id:string; year:number; stage:string; appliedDate:string; paidDate?:string; amount:number; status:string; note?:string; budgetId?:string; component?:string }
export interface InventoryItem { id:string; code:string; name:string; specification:string; acquiredDate:string; value:number; source:string; location:string; condition:string; person:string }
export interface DocumentItem { id:string; name:string; category:string; date:string; relatedId?:string; fileName:string; dataUrl?:string }
export interface AuditItem { id:string; at:string; actor:string; role:string; action:string; entity:string; detail:string }
export interface AppData { budgets:BudgetItem[]; transactions:Transaction[]; disbursements:Disbursement[]; inventory:InventoryItem[]; documents:DocumentItem[]; audit:AuditItem[]; openingBalance:number }
export type Page = 'Dashboard' | 'RKAS' | 'Transaksi' | 'BKU' | 'Pencairan' | 'Pengadaan & Inventaris' | 'Arsip Digital' | 'Laporan' | 'Audit Trail' | 'Pengaturan'
export type EditKind = 'budget' | 'transaction' | 'disbursement' | 'inventory'
