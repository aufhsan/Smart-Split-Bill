import {supabase} from './supabase'
import {settleTx} from './calc'

/** Tagihan & sisa tiap peserta, dihitung dengan jalur yang sama seperti halaman Detail. */
async function personRows(txId:string) {
  const got = await Promise.all(['participants','items','item_assignments','additional_costs','payments']
    .map(t => supabase.from(t).select('*').eq('transaction_id', txId)))
  const failed = got.find(r => r.error)
  if (failed) throw failed.error
  const [participants,items,assignments,costs,payments] = got.map(r => (r.data ?? []) as any[])
  return settleTx({participants,items,assignments,costs,payments}).rows
}

/** Split Bill -> Utang: status & nominal utang mengikuti sisa tagihan pesertanya. */
export async function syncDebts(txId:string) {
  const {data,error} = await supabase.from('debts').select('id,participant_id,amount,is_settled').eq('transaction_id', txId)
  if (error) throw error
  if (!data?.length) return
  const rows = await personRows(txId)
  for (const d of data) {
    const r = rows.find(x => x.pid === d.participant_id)
    if (!r || r.total <= 0) continue
    // Belum lunas: nominal = sisa. Lunas: nominal = tagihan penuh (untuk riwayat).
    const next = {is_settled: r.sisa <= 0, amount: r.sisa > 0 ? r.sisa : r.total}
    if (next.is_settled === d.is_settled && next.amount === Number(d.amount)) continue
    const res = await supabase.from('debts').update(next).eq('id', d.id)
    if (res.error) throw res.error
  }
}

/** Utang -> Split Bill: catat pembayaran sebesar sisa, lalu samakan utangnya. Aman diulang. */
export async function settleDebt(d:{id:string; transaction_id:string|null; participant_id:string|null}) {
  if (d.transaction_id && d.participant_id) {
    const r = (await personRows(d.transaction_id)).find(x => x.pid === d.participant_id)
    if (r && r.sisa > 0) {
      const {error} = await supabase.from('payments').insert({transaction_id:d.transaction_id, participant_id:d.participant_id, amount:r.sisa, note:'Lunas via Utang'})
      if (error) throw error
    }
    await syncDebts(d.transaction_id)
  }
  // Utang manual, atau peserta tanpa tagihan: cukup tandai lunas.
  const {data,error} = await supabase.from('debts').update({is_settled:true}).eq('id', d.id).select().single()
  if (error) throw error
  return data
}
