export const idr=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0)
export const today=()=>new Date().toISOString().slice(0,10)
export const uid=()=>crypto.randomUUID()
export const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
export const balance=(opening:number,txs:{type:string;amount:number;status:string}[])=>opening+txs.filter(t=>t.status==='posted').reduce((s,t)=>s+(t.type==='income'?t.amount:-t.amount),0)
// Terima angka polos ("8450000"), angka berformat ("8.450.000"), atau mata uang ("Rp 8.450.000").
// Number("Rp 8.450.000") adalah NaN, jadi harus dibersihkan lebih dulu.
export const rupiahInput=(v:string)=>{
  const s=String(v??'').trim()
  if(s==='')return 0
  const plain=Number(s)
  if(Number.isFinite(plain))return Math.max(0,Math.round(plain))
  const digits=s.replace(/\D/g,'')
  return Math.max(0,Math.round(Number(digits)||0))
}
