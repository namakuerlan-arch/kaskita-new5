'use client'
import { useEffect, useState } from 'react'
import { sb } from '../lib/supabase'
const rp = n => 'Rp ' + Math.round(+n || 0).toLocaleString('id-ID')
const today = new Date().toISOString().slice(0, 10), ym = today.slice(0, 7)
const sum = a => a.reduce((s, x) => s + (+x.amount || 0), 0)

function Crud({ table, fields, cols, defaults = {}, filter, actions, calc, onChange }) {
  const [rows, setRows] = useState([]), [f, setF] = useState({}), [eid, setEid] = useState(null)
  const load = async () => {
    let q = sb.from(table).select('*').order('created_at', { ascending: false })
    if (filter) q = q.eq(filter[0], filter[1])
    const { data } = await q; setRows(data || [])
  }
  useEffect(() => { load() }, [filter && filter[1]])
  const save = async () => {
    const p = { ...defaults }
    fields.forEach(x => { let v = f[x.k]; if (v === '' || v === undefined) v = null
      if (v !== null && x.t === 'number') v = +v
      if (v !== null && x.t === 'month') v = v.slice(0, 7) + '-01'
      p[x.k] = v })
    if (calc) Object.assign(p, calc(p, !!eid))
    const r = eid ? await sb.from(table).update(p).eq('id', eid) : await sb.from(table).insert(p)
    if (r.error) return alert(r.error.message)
    setF({}); setEid(null); load(); onChange && onChange()
  }
  const del = async id => { if (!confirm('Hapus?')) return; const r = await sb.from(table).delete().eq('id', id); if (r.error) alert(r.error.message); load(); onChange && onChange() }
  return <div className="c">
    <div className="g">{fields.map(x => <label key={x.k} className="m">{x.l}
      {x.o ? <select value={f[x.k] || ''} onChange={e => setF({ ...f, [x.k]: e.target.value })}><option value="">-</option>{x.o.map(o => <option key={o.v ?? o} value={o.v ?? o}>{o.l ?? o}</option>)}</select>
        : <input style={{ width: '100%', boxSizing: 'border-box' }} type={x.t === 'number' ? 'number' : x.t === 'month' ? 'month' : x.t === 'date' ? 'date' : 'text'}
          value={x.t === 'month' ? (f[x.k] || '').slice(0, 7) : f[x.k] ?? ''} onChange={e => setF({ ...f, [x.k]: e.target.value })} />}
    </label>)}</div>
    <p><button className="p" onClick={save}>{eid ? 'Simpan perubahan' : 'Tambah'}</button> {eid && <button onClick={() => { setEid(null); setF({}) }}>Batal</button>}</p>
    <div style={{ overflowX: 'auto' }}><table><thead><tr>{cols.map(c => <th key={c[0]}>{c[0]}</th>)}<th></th></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>{cols.map(c => <td key={c[0]}>{c[1](r)}</td>)}
        <td style={{ whiteSpace: 'nowrap' }}>{actions && actions(r, load)} <button onClick={() => { setEid(r.id); setF(r) }}>✏️</button> <button onClick={() => del(r.id)}>🗑</button></td></tr>)}</tbody></table></div>
  </div>
}

function Dashboard({ cats }) {
  const [d, setD] = useState(null)
  useEffect(() => { (async () => {
    const [tx, bd, ds] = await Promise.all([
      sb.from('transactions').select('*').gte('date', ym + '-01').order('date', { ascending: false }),
      sb.from('budgets').select('*,budget_items(*)').lte('start_date', today).gte('end_date', today),
      sb.from('debts').select('*').eq('status', 'Aktif')])
    setD({ tx: tx.data || [], bd: bd.data || [], ds: ds.data || [] }) })() }, [])
  if (!d) return <p>Memuat…</p>
  const inc = sum(d.tx.filter(t => t.type === 'income')), exp = sum(d.tx.filter(t => t.type === 'expense'))
  const cn = id => (cats.find(c => c.id === id) || {}).name || '-'
  const per = {}; d.tx.filter(t => t.type === 'expense').forEach(t => per[cn(t.category_id)] = (per[cn(t.category_id)] || 0) + +t.amount)
  const d7 = d.ds.map(x => { const dt = new Date(); const diff = x.due_day - dt.getDate(); return { ...x, diff: diff < 0 ? diff + 30 : diff } }).filter(x => x.diff <= 7)
  return <>
    <div className="g"><div className="c"><div className="m">Sisa bulan ini</div><div className="big">{rp(inc - exp)}</div></div>
      <div className="c"><div className="m">Pemasukan</div><div className="big">{rp(inc)}</div></div>
      <div className="c"><div className="m">Pengeluaran</div><div className="big">{rp(exp)}</div></div></div>
    {d.bd.map(b => { const plan = sum(b.budget_items.filter(i => i.type === 'expense')) || +b.initial_amount, pct = plan ? Math.round(exp / plan * 100) : 0
      return <div className="c" key={b.id}><b>{b.name}</b> — terpakai {rp(exp)} / {rp(plan)} ({pct}%) · sisa {rp(plan - exp)} {pct >= 100 && '🔴 Over budget'}{pct >= 80 && pct < 100 && '🟠 ≥80%'}
        <div className="bar"><i className={pct > 100 ? 'r' : ''} style={{ width: Math.min(pct, 100) + '%' }} /></div></div> })}
    {d7.length > 0 && <div className="c">🔔 <b>Angsuran jatuh tempo ≤ 7 hari</b>{d7.map(x => <div key={x.id}>{x.creditor}: {rp(x.monthly_payment)} — {x.diff === 0 ? 'hari ini' : 'H-' + x.diff}</div>)}</div>}
    <div className="c"><b>Pengeluaran per kategori</b>{Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => <div key={k}>{k} · {rp(v)} ({Math.round(v / exp * 100)}%)<div className="bar"><i style={{ width: v / exp * 100 + '%' }} /></div></div>)}</div>
    <div className="c"><b>10 transaksi terakhir</b><table><tbody>{d.tx.slice(0, 10).map(t => <tr key={t.id}><td>{t.date}</td><td>{cn(t.category_id)}</td><td>{t.note}</td><td>{t.created_name}</td><td style={{ color: t.type === 'income' ? 'green' : 'crimson' }}>{t.type === 'income' ? '+' : '-'}{rp(t.amount)}</td></tr>)}</tbody></table></div>
  </>
}

function Budget({ cats }) {
  const [sel, setSel] = useState(null), [skip, setSkip] = useState({}), [bs, setBs] = useState([])
  const clone = async b => {
    const name = prompt('Nama budget baru', b.name + ' (clone)'); if (!name) return
    const sh = s => { const d = new Date(s); d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10) }
    const { data: nb, error } = await sb.from('budgets').insert({ name, start_date: sh(b.start_date), end_date: sh(b.end_date), initial_amount: b.initial_amount, description: b.description }).select().single()
    if (error) return alert(error.message)
    const { data: its } = await sb.from('budget_items').select('*').eq('budget_id', b.id)
    const ins = (its || []).filter(i => !skip[i.id]).map(({ id, created_at, household_id, ...r }) => ({ ...r, budget_id: nb.id }))
    if (ins.length) await sb.from('budget_items').insert(ins)
    alert('Budget di-clone (' + ins.length + ' item)'); setSel(nb.id)
  }
  return <>
    <Crud table="budgets" fields={[{ k: 'name', l: 'Nama' }, { k: 'start_date', l: 'Mulai', t: 'date' }, { k: 'end_date', l: 'Selesai', t: 'date' }, { k: 'initial_amount', l: 'Initial amount', t: 'number' }, { k: 'description', l: 'Deskripsi' }]}
      cols={[['Nama', r => r.name], ['Periode', r => r.start_date + ' → ' + r.end_date], ['Initial', r => rp(r.initial_amount)]]}
      actions={r => <><button onClick={() => { setSel(r.id); setSkip({}) }}>Item</button> <button onClick={() => clone(r)}>Clone</button></>} />
    {sel && <><h3>Item budget</h3><p className="m">Untuk Clone: hilangkan centang item yang tidak ingin disalin ke budget berikutnya, lalu klik Clone.</p>
      <Crud table="budget_items" filter={['budget_id', sel]} defaults={{ budget_id: sel }}
        fields={[{ k: 'type', l: 'Jenis', o: [{ v: 'income', l: 'Pendapatan' }, { v: 'expense', l: 'Pengeluaran' }] }, { k: 'name', l: 'Nama pos' }, { k: 'amount', l: 'Nominal', t: 'number' }]}
        cols={[['Jenis', r => r.type === 'income' ? 'Pendapatan' : 'Pengeluaran'], ['Pos', r => r.name], ['Nominal', r => rp(r.amount)]]}
        actions={r => <input type="checkbox" checked={!skip[r.id]} onChange={e => setSkip({ ...skip, [r.id]: !e.target.checked })} />} /></>}
  </>
}

const annuity = (P, rate, n) => { const r = rate / 1200; return r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n }

function Main({ me, out }) {
  const [tab, setTab] = useState('Dashboard'), [cats, setCats] = useState([]), [k, setK] = useState(0)
  const loadCats = async () => { const { data } = await sb.from('categories').select('*').order('name'); setCats(data || []); setK(k + 1) }
  useEffect(() => { loadCats() }, [])
  const co = t => cats.filter(c => !t || c.type === t).map(c => ({ v: c.id, l: (c.icon || '') + ' ' + c.name }))
  const exportCsv = async () => {
    const { data } = await sb.from('transactions').select('*').order('date')
    const cn = id => (cats.find(c => c.id === id) || {}).name || ''
    const csv = 'tanggal,jenis,kategori,nominal,keterangan,pencatat\n' + (data || []).map(t => [t.date, t.type, cn(t.category_id), t.amount, '"' + (t.note || '').replace(/"/g, '""') + '"', t.created_name].join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'transaksi.csv'; a.click()
  }
  const tabs = ['Dashboard', 'Transaksi', 'Budget', 'Aset', 'Hutang', 'Goals', 'Kategori', 'Profil']
  return <div className="w"><h2>💚 KasKita <button style={{ float: 'right' }} onClick={out}>Keluar</button></h2>
    <nav>{tabs.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
    {tab === 'Dashboard' && <Dashboard cats={cats} />}
    {tab === 'Transaksi' && <><button onClick={exportCsv}>📤 Export CSV</button><Crud table="transactions" defaults={{ created_name: me.name }}
      fields={[{ k: 'type', l: 'Jenis', o: [{ v: 'expense', l: 'Pengeluaran' }, { v: 'income', l: 'Pemasukan' }] }, { k: 'amount', l: 'Nominal', t: 'number' }, { k: 'category_id', l: 'Kategori', o: co() }, { k: 'date', l: 'Tanggal', t: 'date' }, { k: 'note', l: 'Keterangan' }]}
      cols={[['Tgl', r => r.date], ['Kategori', r => (cats.find(c => c.id === r.category_id) || {}).name], ['Ket.', r => r.note], ['Pencatat', r => r.created_name], ['Nominal', r => (r.type === 'income' ? '+' : '-') + rp(r.amount)]]} /></>}
    {tab === 'Budget' && <Budget cats={cats} />}
    {tab === 'Aset' && <Crud table="assets"
      fields={[{ k: 'name', l: 'Nama aset' }, { k: 'kind', l: 'Jenis', o: ['Properti', 'Kendaraan', 'Investasi', 'Logam Mulia', 'Lainnya'] }, { k: 'amount', l: 'Nominal', t: 'number' }, { k: 'acquired_on', l: 'Tgl perolehan', t: 'date' }, { k: 'monthly_yield', l: 'Estimasi hasil/bulan', t: 'number' }, { k: 'note', l: 'Catatan' }]}
      cols={[['Aset', r => r.name], ['Jenis', r => r.kind], ['Nilai', r => rp(r.amount)], ['Hasil/bln', r => rp(r.monthly_yield)]]} />}
    {tab === 'Hutang' && <Crud table="debts"
      calc={(p, edit) => { const m = annuity(p.principal, p.rate || 0, p.tenor); const d = new Date(); d.setMonth(d.getMonth() + (p.tenor || 0)); return { monthly_payment: Math.round(m), payoff_date: d.toISOString().slice(0, 10), ...(edit ? {} : { outstanding: p.principal }) } }}
      fields={[{ k: 'creditor', l: 'Kreditur' }, { k: 'kind', l: 'Jenis', o: ['KPR', 'KPM', 'Credit Card', 'Pinjaman Pribadi', 'Lainnya'] }, { k: 'rate', l: 'Bunga %/thn', t: 'number' }, { k: 'principal', l: 'Total hutang', t: 'number' }, { k: 'outstanding', l: 'Sisa outstanding (edit manual)', t: 'number' }, { k: 'tenor', l: 'Tenor (bulan)', t: 'number' }, { k: 'due_day', l: 'Tgl jatuh tempo (1-31)', t: 'number' }, { k: 'status', l: 'Status', o: ['Aktif', 'Lunas'] }]}
      cols={[['Kreditur', r => r.creditor + ' (' + r.kind + ')'], ['Sisa', r => rp(r.outstanding)], ['Angsuran', r => rp(r.monthly_payment)], ['Jatuh tempo', r => 'tgl ' + r.due_day], ['Lunas ±', r => r.payoff_date], ['Status', r => r.status]]}
      actions={(r, load) => r.status === 'Aktif' && <button onClick={async () => { const pr = r.monthly_payment - r.outstanding * (r.rate || 0) / 1200, o = Math.max(0, r.outstanding - pr); await sb.from('debts').update({ outstanding: Math.round(o), status: o <= 0 ? 'Lunas' : 'Aktif' }).eq('id', r.id); load() }}>Bayar</button>} />}
    {tab === 'Goals' && <Crud table="goals"
      fields={[{ k: 'name', l: 'Nama goal' }, { k: 'target_amount', l: 'Target nominal', t: 'number' }, { k: 'target_month', l: 'Target (bulan/tahun)', t: 'month' }, { k: 'priority', l: 'Prioritas', o: ['Tinggi', 'Sedang', 'Rendah'] }]}
      cols={[['Goal', r => r.name + ' (' + r.priority + ')'], ['Target', r => rp(r.target_amount) + ' · ' + (r.target_month || '').slice(0, 7)], ['Sisihan/bln', r => { const n = Math.max(1, (new Date(r.target_month).getFullYear() - new Date().getFullYear()) * 12 + new Date(r.target_month).getMonth() - new Date().getMonth()); return rp(r.target_amount / n) }],
        ['Terkumpul', r => { const p = Math.round(r.saved / r.target_amount * 100); return <>{rp(r.saved)} ({p}%)<div className="bar"><i style={{ width: Math.min(p, 100) + '%' }} /></div></> }]]}
      actions={(r, load) => <button onClick={async () => { const v = +prompt('Setoran (Rp)'); if (v > 0) { await sb.from('goals').update({ saved: +r.saved + v }).eq('id', r.id); load() } }}>+ Setor</button>} />}
    {tab === 'Kategori' && <Crud table="categories" onChange={loadCats}
      fields={[{ k: 'name', l: 'Nama' }, { k: 'type', l: 'Jenis', o: [{ v: 'expense', l: 'Pengeluaran' }, { v: 'income', l: 'Pemasukan' }] }, { k: 'icon', l: 'Ikon (emoji)' }]}
      cols={[['Ikon', r => r.icon], ['Nama', r => r.name], ['Jenis', r => r.type]]} />}
    {tab === 'Profil' && <div className="c"><p>Nama: <b>{me.name}</b> ({me.role})</p>
      <p className="m">Kode undangan pasangan (bagikan, maks. 5 anggota):</p><code>{me.household_id}</code></div>}
  </div>
}

export default function Page() {
  const [sess, setSess] = useState(undefined), [me, setMe] = useState(undefined), [e, setE] = useState(''), [p, setP] = useState(''), [name, setName] = useState(''), [code, setCode] = useState('')
  useEffect(() => { sb.auth.getSession().then(({ data }) => setSess(data.session)); const { data } = sb.auth.onAuthStateChange((_, s) => setSess(s)); return () => data.subscription.unsubscribe() }, [])
  const loadMe = async () => { const { data } = await sb.from('members').select('*').maybeSingle(); setMe(data) }
  useEffect(() => { if (sess) loadMe(); else setMe(undefined) }, [sess])
  const auth = async up => { const r = up ? await sb.auth.signUp({ email: e, password: p }) : await sb.auth.signInWithPassword({ email: e, password: p }); if (r.error) alert(r.error.message); else if (up && !r.data.session) alert('Cek email untuk konfirmasi, lalu login.') }
  const rpc = async (fn, args) => { const r = await sb.rpc(fn, args); if (r.error) alert(r.error.message); else loadMe() }
  if (sess === undefined) return <div className="w">Memuat…</div>
  if (!sess) return <div className="w"><div className="c"><h2>💚 KasKita</h2><p><input placeholder="Email" value={e} onChange={x => setE(x.target.value)} /></p><p><input type="password" placeholder="Password" value={p} onChange={x => setP(x.target.value)} /></p><button className="p" onClick={() => auth(false)}>Masuk</button> <button onClick={() => auth(true)}>Daftar</button></div></div>
  if (me === undefined) return <div className="w">Memuat…</div>
  if (!me) return <div className="w"><div className="c"><h3>Mulai</h3><p><input placeholder="Nama Anda" value={name} onChange={x => setName(x.target.value)} /></p>
    <p><button className="p" onClick={() => rpc('create_household', { hname: 'Keluarga ' + name, myname: name })}>Buat rumah tangga baru</button></p>
    <p className="m">atau gabung dengan kode undangan pasangan:</p><p><input placeholder="Kode undangan" value={code} onChange={x => setCode(x.target.value)} /> <button onClick={() => rpc('join_household', { hid: code, myname: name })}>Gabung</button></p></div></div>
  return <Main me={me} out={() => sb.auth.signOut()} />
}
