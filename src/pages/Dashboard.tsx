import {useEffect,useMemo,useState} from 'react'
import type {ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {rp,txDate} from '../lib/format'
import {TX_COLS,loadSettlements} from '../lib/settle'
import type {Settle,Tx} from '../lib/settle'
import TxLink from '../components/TxLink'

const RECENT = 5
const RECENT_TX = 3
type Debt = {debtor:string; creditor:string; amount:number; item:string; created_at:string}
type Pair = {key:string; label:string; total:number; item:string; date:string}
const glass = 'min-w-0 rounded-xl border border-white/70 bg-white/65 shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl'
const stat = glass + ' p-3.5 sm:p-5 lg:p-4'
const panel = glass + ' p-4 sm:p-6 lg:p-4'
const title = 'min-w-0 truncate text-base font-extrabold sm:text-lg'
const more = 'inline-flex min-h-11 items-center whitespace-nowrap text-xs sm:text-sm font-semibold text-brand hover:underline'
const monthKey = (ms:number) => new Date(ms + 7*3600e3).toISOString().slice(0,7)      // bulan menurut WIB (UTC+7, tanpa DST)

function greeting() {                                                                // sapaan menurut jam WIB
  const h = new Date(Date.now() + 7*3600e3).getUTCHours()
  return h >= 4 && h < 11 ? 'Selamat pagi' : h < 15 && h >= 11 ? 'Selamat siang' : h >= 15 && h < 18 ? 'Selamat sore' : 'Selamat malam'
}
function SummaryCard({label,value,hint,tone,to}:{label:string; value:ReactNode; hint:string; tone?:string; to?:string}) {
  const body = <>
    <p className="text-xs font-semibold leading-tight text-slate-600 sm:truncate sm:text-sm sm:leading-5">{label}</p>
    <p className={`mt-1 truncate text-lg font-bold tabular-nums sm:text-2xl lg:font-extrabold ${tone ?? ''}`}>{value}</p>
    <p className="mt-1 text-[11px] leading-tight text-slate-500 sm:truncate sm:text-xs sm:leading-4">{hint}</p></>
  return to ? <Link to={to} className={stat + ' block hover:bg-white/80'}>{body}</Link> : <div className={stat}>{body}</div>
}

export default function Dashboard() {
  const [rows,setRows] = useState<Tx[]|null>(null), [err,setErr] = useState('')
  const [settle,setSettle] = useState<Map<string,Settle>|null>(null), [settleErr,setSettleErr] = useState(false)
  const [debts,setDebts] = useState<Debt[]|null>(null), [debtErr,setDebtErr] = useState(false)
  useEffect(() => { supabase.from('debts').select('debtor,creditor,amount,item,created_at').eq('is_settled',false).order('created_at',{ascending:false})
    .then(({data,error}) => { if (error) setDebtErr(true); else setDebts(data as Debt[]) }) }, [])
  // Data sudah terurut terbaru dulu, jadi item & tanggal pertama tiap pasangan adalah yang terbaru.
  const debt = useMemo(() => {
    const m = new Map<string,Pair>()
    let total = 0
    for (const d of debts ?? []) {
      const key = JSON.stringify([d.debtor.trim().toLowerCase(), d.creditor.trim().toLowerCase()])
      const p = m.get(key) ?? {key, label:`${d.debtor} → ${d.creditor}`, total:0, item:d.item, date:d.created_at}
      p.total += Number(d.amount); total += Number(d.amount); m.set(key, p)
    }
    return {total, pairs:[...m.values()]}
  }, [debts])
  useEffect(() => { supabase.from('transactions').select(TX_COLS)
    .order('transacted_at',{ascending:false}).order('created_at',{ascending:false})       // terbaru dulu, lalu created_at terbaru
    .then(({data,error}) => {
      if (error) setErr(error.message)
      const list = (data as Tx[]|null) ?? []
      setRows(list)
      loadSettlements(list).then(setSettle).catch(() => setSettleErr(true))
    }) }, [])

  const stats = useMemo(() => {
    const list = rows ?? [], nowKey = monthKey(Date.now())
    const total = list.reduce((s,t) => s + Number(t.total), 0)
    const month = list.filter(t => monthKey(Date.parse(t.transacted_at)) === nowKey).reduce((s,t) => s + Number(t.total), 0)
    let owed = 0, open = 0
    if (settle) for (const t of list) { const s = settle.get(t.id); if (s && !s.lunas) { owed += s.remaining; open++ } }
    return {total, month, owed, open, count:list.length}
  }, [rows, settle])

  const loading = rows === null
  const settleVal = (v:ReactNode) => settleErr ? '—' : settle ? v : '…'
  return <main className="min-w-0 space-y-4 sm:space-y-6 p-4 sm:p-6 lg:p-8">
    <header>
      <div className="min-w-0"><h1 className="truncate text-2xl font-extrabold tracking-tight">{greeting()} 👋</h1>
        <p className="text-sm text-slate-600">Ringkasan patungan dan pembayaran Anda.</p></div></header>

    <section aria-label="Ringkasan" className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
      <SummaryCard label="Total Pengeluaran" value={loading ? '…' : rp(stats.total)} hint={loading ? ' ' : `Bulan ini: ${rp(stats.month)}`}/>
      <SummaryCard label="Split Bill Belum Lunas" tone={settle && stats.owed > 0 ? 'text-amber-700' : ''}
        value={loading ? '…' : settleVal(rp(stats.owed))} hint={loading ? ' ' : settleErr ? 'Status pembayaran gagal dimuat' : settle ? `${stats.open} transaksi belum lunas` : 'Menghitung…'}/>
      <SummaryCard label="Utang Belum Lunas" to="/utang" tone={debt.total > 0 ? 'text-amber-700' : ''}
        value={debtErr ? '—' : debts ? rp(debt.total) : '…'} hint={debtErr ? 'Data utang gagal dimuat' : debts ? `${debt.pairs.length} pasangan belum lunas` : 'Menghitung…'}/>
      <SummaryCard label="Total Transaksi" value={loading ? '…' : stats.count}
        hint={loading ? ' ' : settleErr ? ' ' : settle ? `${stats.count - stats.open} lunas` : 'Menghitung…'}/></section>

    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

    <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
      <section className={panel + ' space-y-2 sm:space-y-3'}>
        <div className="flex items-center justify-between gap-3"><h2 className={title}>Transaksi Terbaru</h2>
          <Link to="/riwayat" className={more}>Lihat semua →</Link></div>
        {loading ? <p className="text-sm text-slate-600">Memuat…</p> : rows.length === 0
          ? <p className="text-sm text-slate-600">{err ? 'Transaksi gagal dimuat.' : 'Belum ada transaksi. Buat yang pertama dan masukkan menu dari struk.'}</p>
          : <ul className="space-y-2">
            {rows.slice(0, RECENT_TX).map(t => <li key={t.id} className="flex overflow-hidden rounded-xl border border-white/60 bg-white/50 hover:bg-white/80"><TxLink t={t} s={settle?.get(t.id)}/></li>)}</ul>}
      </section>

      <section className={panel + ' flex flex-col gap-2 sm:gap-3'}>
        <div className="flex items-center justify-between gap-2"><h2 className={title}>Utang Belum Lunas</h2>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3"><Link to="/utang" aria-label="Lihat semua utang" className={more}><span className="mr-1 hidden sm:inline">Lihat</span><span className="capitalize sm:normal-case">semua</span>&nbsp;→</Link>
            <Link to="/utang/baru" className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-brand/90 px-2.5 text-xs font-bold text-white hover:bg-brand-dark sm:px-3 sm:text-sm">+&nbsp;<span className="hidden sm:inline">Hutang&nbsp;</span>Baru</Link></div></div>
        {debt.pairs.length === 0
          ? <p className="text-sm text-slate-600">{debtErr ? 'Data utang gagal dimuat.' : debts ? 'Tidak ada utang yang belum lunas.' : 'Memuat…'}</p>
          : <ul className="space-y-2">
            {debt.pairs.slice(0, RECENT).map(p => <li key={p.key}>
              <Link to="/utang" className="flex items-center justify-between gap-3 rounded-xl border border-white/60 bg-white/50 p-3 hover:bg-white/80 sm:p-4">
                <div className="min-w-0"><p className="truncate font-semibold">{p.label}</p>
                  <p className="truncate text-sm text-slate-500">{p.item || 'Tanpa keterangan'} · {txDate(p.date, false)}</p></div>
                <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
                  <p className="text-right font-bold tabular-nums"><span className="block text-xs font-semibold text-slate-500">Total</span>{rp(p.total)}</p>
                  <span aria-hidden="true" className="font-bold text-slate-400">&gt;</span></div></Link></li>)}</ul>}
      </section>
    </div>
  </main>
}
