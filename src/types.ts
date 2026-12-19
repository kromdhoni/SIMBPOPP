export type Role = 'admin'|'operator'|'bendahara'|'kepala_sekolah'
export type TxType = 'income'|'expense'
export type TxStatus = 'draft'|'posted'|'void'
export interface BudgetItem { id:string; year:number; code:string; component:string; description:string; volume:number; unit:string; unitPrice:number; status:'draft'|'active'|'archived'; createdAt:string; reported?:boolean }
export interface Transaction { id:string; year:number; date:string; type:TxType; description:string; category:string; budgetId?:string; amount:number; method:string; vendor?:string; receiptNo?:string; status:TxStatus; createdAt:string; createdBy:string; reason?:string; documentIds?:string[]; reported?:boolean
  // Fase 2 (modul BPOPP) — semua opsional agar data lama tetap valid:
  streamId?:string; accountId?:string; transferKind?:'normal'|'bank_to_cash'|'cash_to_bank'|'disbursement_in'; pairId?:string; periodMonth?:number; receiptId?:string; importSource?:string }
export interface Disbursement { id:string; year:number; stage:string; appliedDate:string; paidDate?:string; amount:number; status:string; note?:string; budgetId?:string; component?:string }
export interface InventoryItem { id:string; code:string; name:string; specification:string; acquiredDate:string; value:number; source:string; location:string; condition:string; person:string }
export interface DocumentItem { id:string; name:string; category:string; date:string; relatedId?:string; fileName:string; dataUrl?:string }
export interface AuditItem { id:string; at:string; actor:string; role:string; action:string; entity:string; detail:string }
export interface AppData { budgets:BudgetItem[]; transactions:Transaction[]; disbursements:Disbursement[]; inventory:InventoryItem[]; documents:DocumentItem[]; audit:AuditItem[]; openingBalance:number
  // Fase 2: receipts + counter SEQ global per tahun (nomor terbit tidak dipakai ulang):
  receipts:Receipt[]; receiptCounters:{ year:number; lastSeq:number }[]
  // Fase 3: penutupan kas (RPK) + pemeriksaan kas (BAPK) per bulan:
  closings:CashClosing[]; inspections:CashInspection[]
  // Fase 4a: RKAS berversi (lapisan di atas BudgetItem; ID item migrasi dipertahankan):
  plans:BudgetPlan[]; planItems:BudgetPlanItem[]
  // Fase 4b: catatan dokumen yang dibangkitkan (snapshot params saat generate):
  artifacts:DocumentArtifact[]
  // Fase 5: temuan validasi R1–R15 (menandai, tidak memperbaiki):
  anomalies:Anomaly[] }
// ---- Mesin validasi (Fase 5 modul BPOPP) ----
export type RuleCode = 'R1'|'R2'|'R3'|'R4'|'R5'|'R6'|'R7'|'R8'|'R9'|'R10'|'R11'|'R12'|'R13'|'R14'|'R15'
export type Anomaly = { id:string; ruleCode:RuleCode; severity:'info'|'warning'|'error'; entityRefs:{ type:string; id:string }[]; message:string; evidence:string; detectedAt:string; status:'open'|'reviewed'|'exempted'|'fixed'; resolutionNote?:string; detectedBy:'system'|string }
// ---- Generator dokumen (Fase 4b modul BPOPP) ----
export type DocumentArtifact = { id:string; docType:'rkas'|'kuitansi'|'bku'|'rpk'|'bapk'|'anomali'; format:'pdf'|'xlsx'|'docx'; audience:'internal'|'dinas'; paramsSnapshot:string; generatedAt:string; generatedBy:string }
// ---- RKAS berversi (Fase 4a modul BPOPP) ----
export type BudgetPlanSignatory = { role:string; name:string; nip?:string }
export type BudgetPlan = { id:string; year:number; streamId:string; format:'official'|'tw'; versionType:'awal'|'perubahan'; supersedesId?:string
  status:'draft'|'submitted'|'approved'|'revoked'; approvedAt?:string
  signatoriesSnapshot:BudgetPlanSignatory[]; semesterLabel?:string; note?:string }
export type BudgetPlanItem = { id:string; planId:string; parentItemId?:string; level:'group'|'code'|'item'
  groupLabel?:string; expenseCodeId?:string; categoryId?:string
  description:string; volume:number; unit:string; unitPrice:number; amount:number
  allocations:{ tw:number; amount:number }[]; monthAllocations?:{ month:number; amount:number }[]
  reported:boolean; importSource?:string }
// ---- RPK & BAPK (Fase 3 modul BPOPP) ----
export type PaperDenom = { denom:number; count:number }
export type CashClosing = { id:string; year:number; month:number; streamId:string; closingDate:string; closingOfficer:string; previousClosingDate?:string
  receiptsTotal:number; expensesTotal:number; bkuBalance:number; cashBalance:number
  paper:PaperDenom[]; coins:number; bankBalance:number; activityAdvance:number; taxUnpaid:number
  paperTotal:number; subTotal:number; total:number; difference:number; differenceExplanation?:string
  status:'draft'|'signed'; signedAt?:string; importSource?:string }
export type CashInspection = { id:string; year:number; month:number; streamId:string; inspectionDate:string
  inspector:string; inspectorDecreeId?:string; treasurer:string; treasurerDecreeId?:string
  cash:number; bankBalance:number; activityAdvance:number; taxUnpaid:number
  balancePerCash:number; balancePerBku:number; difference:number; narrative:string
  signatureSnapshot:{ inspector:string; treasurer:string }
  status:'draft'|'signed'; signedAt?:string; importSource?:string }
// ---- Kuitansi (Fase 2 modul BPOPP) ----
export type ReceiptNumberSegments = { seq:number; schoolCode:string; program:'BPOPP'; component:'BBJ'|'BM'; monthRoman:string; year:number }
export type ReceiptApprover = { role:string; name:string }
export type ReceiptLine = { id:string; receiptId:string; description:string; qty:number; unit:string; unitPrice:number; subtotal:number; transactionId?:string }
export type Receipt = { id:string; number:string; numberSegments:ReceiptNumberSegments; component:'BBJ'|'BM'; categoryId?:string; amount:number; amountInWords:string; date:string; settleDate?:string; payerName:string; providerName:string; providerOnBehalfOf?:string; approverSnapshot?:ReceiptApprover[]; status:'draft'|'signed'|'settled'; lines:ReceiptLine[]; importSource?:string }
export type Page = 'Dashboard' | 'RKAS' | 'Transaksi' | 'Kuitansi' | 'RPK & BAPK' | 'BKU' | 'Anomali' | 'Pencairan' | 'Pengadaan & Inventaris' | 'Arsip Digital' | 'Laporan' | 'Audit Trail' | 'Pengaturan' | 'Master Data'
export type EditKind = 'budget' | 'transaction' | 'disbursement' | 'inventory'
// ---- Master data (Fase 1 modul BPOPP) ----
export type OfficialRole = 'kepala_sekolah' | 'bendahara_bopp' | 'bendahara_pengeluaran_pembantu' | 'pemeriksa' | 'kepala_cabang' | 'operator'
export type VerificationStatus = 'terverifikasi' | 'menunggu_sk' | 'historis'
export type Official = { id: string; names: { canonical: string; variants: string[] }; positions: { role: OfficialRole; validFrom?: string; validTo?: string; verification: VerificationStatus }[]; nip?: string; note?: string }
export type Decree = { id: string; kind: 'pemeriksaan_kas' | 'pengangkatan_bendahara'; number: string; date?: string; issuer: string; validFrom?: string; validTo?: string }
export type ExpenseCode = { id: string; code: string; label: string }
export type ActivityCategory = { id: string; canonicalCode: string; label: string; aliases: string[]; formatMapping?: { official?: string; tw?: string } }
export type UnitMaster = { id: string; canonical: string; aliases: string[] }
export type MonthMaster = { id: string; month: number; canonical: string; aliases: string[] }
export type Account = { id: string; streamId: string; type: 'bank' | 'cash'; name: string; reference?: string; openingBalance: number }
export type FundingStream = { id: string; name: string; totalAmount: number; receivedDate?: string; disbursementRef?: string; rkasFormat: 'official' | 'tw'; status: 'active' | 'unreconciled' }
export type Reconciliation = { id: string; streamId: string; question: string; conclusion: 'separate_fund' | 'planning_ceiling' | 'old_error' | 'pending'; resolutionNote?: string; resolvedBy?: string; resolvedAt?: string }
export type SchoolIdentity = { schoolCode: string; receiptSchoolCode: string; schoolName: string; authority: string; office: string; city: string }
export type Masters = { school: SchoolIdentity; officials: Official[]; decrees: Decree[]; expenseCodes: ExpenseCode[]; categories: ActivityCategory[]; units: UnitMaster[]; months: MonthMaster[]; accounts: Account[]; streams: FundingStream[]; reconciliations: Reconciliation[] }
