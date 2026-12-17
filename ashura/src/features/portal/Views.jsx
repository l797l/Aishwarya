import { useState } from 'react'
import Face from '../assistant/Face.jsx'
import { testSpeed, payBill, restartRouter } from '../../services/portal.js'

const Card = ({ children }) => <div className="card" style={{ marginTop: 16 }}>{children}</div>
const Row = ({ icon, title, children }) => <div className="act"><span>{icon}</span><div><b>{title}</b></div>{children}</div>
const Stat = ({ label, value }) => <div className="card"><div className="mut">{label}</div><div className="big">{value}</div></div>

export default function Views({ t, lang, data, view, go, openAssistant }) {
  const [net, setNet] = useState(data.internet)
  const [bill, setBill] = useState(data.bill)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState(false)
  const run = async (key, job) => {
    setBusy(key); setError(false)
    try { await job() } catch { setError(true) }
    setBusy('')
  }
  const money = (n) => new Intl.NumberFormat(lang, { style: 'currency', currency: bill.currency }).format(n)
  const date = (d, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(lang, o).format(new Date(d))
  const paid = bill.status === 'paid'
  const Status = ({ s }) => <span className={s === 'paid' ? 'st' : 'st w'}>{t(s === 'paid' ? 's_paid' : 'due')}</span>
  const Btn = ({ id, label, job }) => <button className="btn" disabled={!!busy} onClick={() => run(id, job)}>{busy === id ? '…' : label}</button>
  const cls = (i) => 'view' + (view === i ? ' on' : '')
  const hero = { minHeight: 140 }

  return (
    <section>
      {error && <div className="notice" role="alert">{t('eServer')}</div>}
      <div className={cls(0)}>
        <div className="card hero">
          <div style={{ flex: 1, minWidth: 220 }}>
            <span className="badge"><span className="dot" />{t('online')}</span>
            <h2>{t('onT')}</h2><p>{t('onS')}</p>
            {Btn({ id: 'speed', label: t('spd'), job: async () => setNet({ ...net, ...(await testSpeed()) }) })}
            <span className="lnk">↓ {net.down} · ↑ {net.up} Mbps</span>
          </div>
          <div className="stage">
            <svg className="orbit" viewBox="0 0 210 210"><circle cx="105" cy="105" r="100" fill="none" stroke="#2a7d68" strokeDasharray="3 7" /><circle cx="105" cy="105" r="82" fill="none" stroke="#1f6a58" /><circle cx="105" cy="5" r="4" fill="#6ee7b7" /></svg>
            <Face style={{ position: 'absolute', inset: 18 }} />
          </div>
        </div>
        <div className="two">
          <div className="card"><div className="row"><span className="mut">{t('plan')}</span><span className="st">{t('active')}</span></div><div className="big">{data.plan.name}</div><div className="mut">{data.plan.speed} Mbps · {t('unlimited')}</div></div>
          <div className="card"><div className="row"><span className="mut">{t('bill')}</span><Status s={bill.status} /></div><div className="big">{money(bill.amount)}</div><div className="mut">{date(bill.dueDate)}</div><button className="more" onClick={() => go(2)}>{t('vb')}</button></div>
        </div>
        <Card>
          <b>{t('rec')}</b>
          {data.activity.map((x) => <Row key={x.date} icon={x.type === 'payment' ? '✅' : '🧾'} title={t(x.type === 'payment' ? 'a2' : 'a1')}><span className="mut">{date(x.date)}</span></Row>)}
        </Card>
      </div>

      <div className={cls(1)}>
        <div className="card hero" style={hero}><div><h2>{t('i_t')}</h2><p>{t('onS')}</p>{Btn({ id: 'router', label: t('i_rs'), job: restartRouter })}</div></div>
        <div className="stats"><Stat label={t('i_dl')} value={net.down + ' Mbps'} /><Stat label={t('i_ul')} value={net.up + ' Mbps'} /><Stat label={t('i_pg')} value={net.ping + ' ms'} /></div>
        <Card><b>{t('i_dev')}</b>{data.devices.map((d) => <Row key={d.name} icon={d.icon} title={d.name}><span className="st">{t('live')}</span></Row>)}</Card>
        <Card><b>{t('i_wifi')}</b><p className="mut">{net.ssid}</p></Card>
      </div>

      <div className={cls(2)}>
        <div className="card hero" style={hero}><div>
          <h2>{t('b_t')}</h2><div className="big">{money(bill.amount)}</div>
          {paid ? <span className="badge">{t('b_paid')}</span> : Btn({ id: 'pay', label: t('b_pay'), job: async () => { await payBill(); setBill({ ...bill, status: 'paid' }) } })}
        </div></div>
        <Card><b>{t('b_hist')}</b>{data.invoices.map((x, i) => <Row key={x.month} icon="🧾" title={date(x.month + '-01', { month: 'long', year: 'numeric' })}><span>{money(x.amount)}</span><Status s={i === 0 ? bill.status : x.status} /></Row>)}</Card>
        <Card><div className="row"><b>{t('b_m')}</b><span dir="ltr">{bill.card}</span></div></Card>
      </div>

      <div className={cls(3)}>
        <div className="card hero" style={hero}><div>
          <h2>{t('s_t')}</h2>
          <button className="btn" onClick={() => openAssistant('chat')}>{t('s_chat')}</button>{' '}
          <button className="btn" onClick={() => openAssistant('voice')}>{t('s_call')}</button>
        </div></div>
        <Card><b>{t('s_faq')}</b>{[1,2,3].map((n) => <details key={n}><summary>{t('q_' + n)}</summary><p>{t('a_' + n)}</p></details>)}</Card>
      </div>
    </section>
  )
}
