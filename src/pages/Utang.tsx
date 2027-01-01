import {useEffect,useMemo,useState} from 'react'
import {Link} from 'react-router-dom'
import {supabase} from '../lib/supabase'
import {settleDebt} from '../lib/debtSync'
import {rp,wib} from '../lib/format'

type Draft = {debtor:string; creditor:string; amount:number; item:string; raw_transcript:string}
type Debt = Draft & {id:string; is_settled:boolean; created_at:string; transaction_id:string|null; participant_id:string|null}

const card = 'rounded-2xl border border-white/70 bg-white/65 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl'
const primary = 'min-h-11 rounded-xl bg-brand/90 px-4 py-2 font-bold text-white hover:bg-brand-dark disabled:opacity-60'
const outline = 'min-h-11 rounded-xl border border-brand px-4 py-2 font-bold text-brand hover:bg-brand/5 disabled:opacity-60'
type Filter = 'semua'|'belum'|'lunas'
const FILTERS:[Filter,string][] = [['semua','Semua'],['belum','Belum Lunas'],['lunas','Lunas']]
const pairKey = (d:Debt) => JSON.stringify([d.debtor.trim().toLowerCase(), d.creditor.trim().toLowerCase()])

export default function Utang() {
  const [debts,setDebts] = useState<Debt[]|null>(null), [busy,setBusy] = useState(''), [err,setErr] = useState('')
  const [openPair,setOpenPair] = useState('')
  const [history,setHistory] = useState(false), [filter,setFilter] = useState<Filter>('semua')

  useEffect(() => {
    supabase.from('debts').select('*').order('created_at',{ascending:false}).then(({data,error}) => {
      if (error) setErr(error.message); else setDebts(data as Debt[])
    })
  }, [])

  // Pasangan hanya menjumlahkan utang yang belum lunas; urutan mengikuti utang terbaru.
  const pairs = useMemo(() => {
    const m = new Map<string,{key:string; label:string; total:number; items:Debt[]}>()
    for (const d of debts ?? []) {
      if (d.is_settled) continue
      const key = pairKey(d), g = m.get(key) ?? {key, label:`${d.debtor} → ${d.creditor}`, total:0, items:[]}
      g.total += Number(d.amount); g.items.push(d); m.set(key, g)
    }
    return [...m.values()]
  }, [debts])

  async function settle(d:Debt) {
    setBusy(d.id); setErr('')
    try {
      const row = await settleDebt(d) as Debt
      setDebts(l => (l ?? []).map(x => x.id === d.id ? row : x))
    } catch (e:any) { setErr(e.message ?? 'Gagal menandai lunas.') }
    setBusy('')
  }

  async function remove(d:Debt) {
    if (!window.confirm(`Hapus utang ${d.debtor} ke ${d.creditor} ${rp(d.amount)}?`)) return
    setBusy(d.id); setErr('')
    const {error} = await supabase.from('debts').delete().eq('id',d.id)
    if (error) setErr(error.message)
    else setDebts(l => (l ?? []).filter(x => x.id !== d.id))
    setBusy('')
  }

  const row = (d:Debt) => <li key={d.id} className="space-y-2 rounded-xl border border-white/60 bg-white/50 p-3">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0 break-words">
        <p className="font-semibold">{d.debtor} → {d.creditor}</p>
        <p className="text-sm text-slate-600">{d.item || 'Tanpa keterangan'}</p>
        <p className="text-xs text-slate-500">{wib(d.created_at)}</p></div>
      <p className={`shrink-0 font-bold tabular-nums ${d.is_settled ? 'text-slate-400 line-through' : ''}`}>{rp(d.amount)}</p></div>
    <div className="flex items-center gap-2">
      {d.is_settled ? <span className="text-sm font-bold text-emerald-700">✓ Lunas</span>
        : <button type="button" className={outline} onClick={() => settle(d)} disabled={!!busy}>Tandai Lunas</button>}
      <button type="button" className="ml-auto min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60" onClick={() => remove(d)} disabled={!!busy}>Hapus</button></div>
  </li>

  const shown = (debts ?? []).filter(d => filter === 'semua' || d.is_settled === (filter === 'lunas'))

  return <main className="mx-auto w-full min-w-0 max-w-3xl space-y-5 p-4 sm:p-6 lg:p-8">
    <header className="flex items-center justify-between gap-4">
      <div className="min-w-0"><h1 className="text-2xl font-extrabold tracking-tight">Utang</h1>
        <p className="text-sm text-slate-600">Total belum lunas per pasangan.</p></div>
      <Link to="/utang/baru" className={primary + ' inline-flex shrink-0 items-center whitespace-nowrap text-sm'}>+ Hutang Baru</Link></header>
    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

    <section aria-label="Daftar pasangan" className="space-y-2">
      {!debts && !err && <p className="text-sm text-slate-600">Memuat…</p>}
      {debts && pairs.length === 0 && <p className="text-sm text-slate-600">Tidak ada utang yang belum lunas.</p>}
      {pairs.map(g => <div key={g.key} className={card + ' space-y-3'}>
        <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-bold"
          aria-expanded={openPair === g.key} onClick={() => setOpenPair(openPair === g.key ? '' : g.key)}>
          <span className="min-w-0 break-words">{g.label}</span>
          <span className="flex shrink-0 items-center gap-2 whitespace-nowrap">
            <span className="text-sm font-extrabold tabular-nums sm:text-base">Total = {rp(g.total)}</span>
            <span aria-hidden="true">{openPair === g.key ? '▲' : '▼'}</span></span></button>
        {openPair === g.key && <ul className="space-y-2">{g.items.map(row)}</ul>}
      </div>)}
    </section>

    <section className="space-y-3">
      <button type="button" className="flex min-h-11 w-full items-center justify-between text-lg font-extrabold" aria-expanded={history} onClick={() => setHistory(!history)}>
        Recent Hutang<span aria-hidden="true">{history ? '▲' : '▼'}</span></button>
      {history && <>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(([v,l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}
            className={filter === v ? primary : outline}>{l}</button>)}</div>
        {debts && shown.length === 0 && <p className="text-sm text-slate-600">Tidak ada data.</p>}
        <ul className="space-y-2">{shown.map(row)}</ul></>}
    </section>
  </main>
}
