import {useEffect,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {supabase} from '../lib/supabase'

type Draft = {debtor:string; creditor:string; amount:number; item:string; raw_transcript:string}

const card = 'rounded-2xl border border-white/70 bg-white/65 p-4 shadow-[0_8px_30px_rgb(15,23,42,0.04)] backdrop-blur-xl'
const field = 'min-h-11 w-full min-w-0 rounded-lg border border-white/80 bg-white/70 px-3 py-2 text-base ring-1 ring-slate-300/50 focus:bg-white/95'
const primary = 'min-h-11 rounded-xl bg-brand/90 px-4 py-2 font-bold text-white hover:bg-brand-dark disabled:opacity-60'
const outline = 'min-h-11 rounded-xl border border-brand px-4 py-2 font-bold text-brand hover:bg-brand/5 disabled:opacity-60'
// Web Speech API belum ada di tipe bawaan TypeScript.
const Speech = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
const MIC_ERR:Record<string,string> = {'not-allowed':'Izin mikrofon ditolak. Aktifkan di pengaturan browser.',
  'no-speech':'Suara tidak terdengar. Coba lagi.', 'audio-capture':'Mikrofon tidak ditemukan.', network:'Pengenalan suara butuh koneksi internet.'}

// Meninggalkan halaman (termasuk lewat "Kembali") menghentikan mikrofon.
export default function UtangBaru() {
  const nav = useNavigate()
  const [text,setText] = useState(''), [interim,setInterim] = useState(''), [listening,setListening] = useState(false)
  const [draft,setDraft] = useState<Draft|null>(null), [busy,setBusy] = useState(''), [err,setErr] = useState('')
  const rec = useRef<any>(null)
  useEffect(() => () => rec.current?.abort(), [])

  function toggleMic() {
    if (listening) { rec.current?.stop(); return }
    const r = new Speech()
    r.lang = 'id-ID'; r.continuous = true; r.interimResults = true
    r.onresult = (e:any) => {
      let done = '', temp = ''
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal) done += e.results[i][0].transcript
        else temp += e.results[i][0].transcript
      if (done) setText(t => `${t} ${done.trim()}`.trim())
      setInterim(temp)
    }
    r.onerror = (e:any) => { if (e.error !== 'aborted') setErr(MIC_ERR[e.error] ?? 'Gagal merekam: ' + e.error) }
    r.onend = () => { setListening(false); setInterim('') }
    rec.current = r; setErr('')
    try { r.start(); setListening(true) } catch { setErr('Gagal memulai rekaman.') }
  }

  async function analyze() {
    const raw = text.trim()
    setBusy('analyze'); setErr(''); setDraft(null)
    const {data,error} = await supabase.functions.invoke('parse-debt', {body:{text:raw}})
    if (error) {
      const body = await (error as any).context?.json?.().catch(() => null)
      setErr(body?.error ?? 'Analisis gagal. Periksa koneksi atau deploy parse-debt.')
    } else setDraft({...(data as Draft), raw_transcript:raw})
    setBusy('')
  }

  const valid = !!draft && !!draft.debtor.trim() && !!draft.creditor.trim() && draft.amount > 0

  async function save() {
    if (!draft || !valid) return
    setBusy('save'); setErr('')
    const row = {...draft, debtor:draft.debtor.trim(), creditor:draft.creditor.trim(), item:draft.item.trim()}
    const {error} = await supabase.from('debts').insert(row)
    if (error) setErr(error.message)
    else nav('/utang', {replace:true})
    setBusy('')
  }

  const input = (key:'debtor'|'creditor'|'item', label:string) => draft && <label className="text-sm font-semibold">{label}
    <input className={field} value={draft[key]} onChange={e => setDraft({...draft, [key]:e.target.value})}/></label>

  return <main className="mx-auto w-full min-w-0 max-w-3xl space-y-5 p-4 sm:p-6 lg:p-8">
    <header className="space-y-1">
      <Link to="/utang" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">← Kembali</Link>
      <h1 className="text-2xl font-extrabold tracking-tight">Hutang Baru</h1>
      <p className="text-sm text-slate-600">Rekam atau ketik, koreksi, lalu analisis.</p></header>

    <section className={card + ' space-y-3'}>
      <textarea className={field} rows={3} maxLength={1000} aria-label="Teks utang" value={text}
        placeholder="Contoh: Aufa utang ke Fajar 15.000 ayam geprek" onChange={e => setText(e.target.value)}/>
      {listening && <p aria-live="polite" className="text-sm text-slate-500">Mendengarkan… {interim}</p>}
      {!Speech && <p className="text-sm text-slate-600">Browser ini tidak mendukung rekam suara. Silakan ketik (atau pakai Chrome).</p>}
      <div className="flex flex-wrap gap-2">
        {Speech && <button type="button" className={outline} onClick={toggleMic} aria-pressed={listening} disabled={!!busy}>{listening ? '■ Berhenti' : '🎤 Rekam Suara'}</button>}
        <button type="button" className={primary} onClick={analyze} disabled={!text.trim() || listening || !!busy}>{busy === 'analyze' ? 'Menganalisis…' : 'Analisis Teks'}</button>
      </div>
    </section>

    {err && <p role="alert" className="text-sm text-red-700">{err}</p>}

    {draft && <section className={card + ' space-y-3'}>
      <h2 className="font-bold">Pratinjau</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {input('debtor','Yang berutang')}{input('creditor','Berutang ke')}
        <label className="text-sm font-semibold">Nominal (Rp)
          <input className={field} inputMode="numeric" value={draft.amount ? draft.amount.toLocaleString('id-ID') : ''}
            onChange={e => setDraft({...draft, amount:Number(e.target.value.replace(/\D/g,'').slice(0,12))})}/></label>
        {input('item','Barang/keperluan')}
      </div>
      {!valid && <p className="text-sm text-amber-700">Lengkapi nama dan nominal sebelum menyimpan.</p>}
      <button type="button" className={primary + ' w-full'} onClick={save} disabled={!valid || !!busy}>{busy === 'save' ? 'Menyimpan…' : 'ACC & Simpan'}</button>
    </section>}

  </main>
}
