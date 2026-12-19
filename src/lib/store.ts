import type {AppData,AuditItem,Role} from '../types'
import {uid} from './format'
const KEY='simbopp-ypm-data-v1'
const demo:AppData={openingBalance:0,budgets:[],transactions:[],disbursements:[],inventory:[],documents:[],audit:[],receipts:[],receiptCounters:[],closings:[],inspections:[],plans:[],planItems:[],artifacts:[],anomalies:[]}
export function loadData():AppData { try { const raw=localStorage.getItem(KEY); return raw?{...demo,...JSON.parse(raw)}:demo } catch { return demo } }
export function saveData(data:AppData){ localStorage.setItem(KEY,JSON.stringify(data)) }
export function log(data:AppData,actor:string,role:Role,action:string,entity:string,detail:string):AppData {
 const item:AuditItem={id:uid(),at:new Date().toISOString(),actor,role,action,entity,detail}
 return {...data,audit:[item,...data.audit]}
}
export const isFirebaseConfigured=()=>Boolean(import.meta.env.VITE_FIREBASE_API_KEY&&import.meta.env.VITE_FIREBASE_PROJECT_ID)
