import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CreditCard, CheckCircle2, FileText, Laptop, Router, Smartphone, Tablet, Tv, Gauge, MessageSquare, Phone } from 'lucide-react'
import Face from '../assistant/Face.jsx'
import { testSpeed, payBill, restartRouter } from '../../services/portal.js'

const DEVICES = { phone: Smartphone, laptop: Laptop, tv: Tv, tablet: Tablet }
const Card = ({ title, children }) => <div className="card gap">{title && <h3>{title}</h3>}{children}</div>
const Row = ({ Icon, title, children }) => <div className="act"><Icon size={18} aria-hidden="true" /><div>{title}</div>{children}</div>

export default function Views({ t, lang, data, view, go, openAssistant }) {
  const client = useQueryClient()
  const onError = () => toast.error(t('eServer'))
  const speed = useMutation({ mutationFn: testSpeed, onError })
  const router = useMutation({ mutationFn: restartRouter, onSuccess: () => toast.success(t('rs_done')), onError })
  const pay = useMutation({ mutationFn: payBill, onSuccess: () => { toast.success(t('b_paid')); return client.invalidateQueries({ queryKey: ['overview'] }) }, onError })

  const { plan, bill, devices, activity, invoices, faq } = data
  const net = { ...data.internet, ...speed.data }
  const money = (n) => new Intl.NumberFormat(lang, { style: 'currency', currency: bill.currency }).format(n)
  const date = (d, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(lang, o).format(new Date(d))
  const status = (s) => <span className={s === 'paid' ? 'st' : 'st w'}>{t(s === 'paid' ? 's_paid' : 'due')}</span>
  const button = (m, label, Icon) => <button className="btn" disabled={m.isPending} onClick={() => m.mutate()}><Icon size={16} />{m.isPending ? t('loading') : label}</button>
  const online = <span className="badge"><span className={'dot' + (net.online ? '' : ' off')} />{t(net.online ? 'online' : 'offline')}</span>
  const cls = (i) => 'view' + (view === i ? ' on' : '')

  return (
    <section>
      <div className={cls(0)}>
        <div className="card hero">
          <div className="hero-text">
            {online}<h2>{t(net.online ? 'onT' : 'offline')}</h2>
            <p>↓ {net.down} Mbps&emsp;↑ {net.up} Mbps</p>
            {button(speed, t('spd'), Gauge)}
          </div>
          <div className="stage">
            <svg className="orbit" viewBox="0 0 210 210"><circle cx="105" cy="105" r="100" fill="none" stroke="#2a7d68" strokeDasharray="3 7" /><circle cx="105" cy="5" r="4" fill="#6ee7b7" /></svg>
            <Face style={{ position: 'absolute', inset: 18 }} />
          </div>
        </div>
        <div className="two">
          <div className="card"><div className="row"><span className="mut">{t('plan')}</span><span className="st">{t('active')}</span></div><div className="big">{plan.name}</div><div className="mut">{plan.speed} Mbps, {t('unlimited')}</div></div>
          <div className="card"><div className="row"><span className="mut">{t('bill')}</span>{status(bill.status)}</div><div className="big">{money(bill.amount)}</div><div className="mut">{date(bill.dueDate)}</div><button className="more" onClick={() => go(2)}>{t('vb')}</button></div>
        </div>
        <Card title={t('rec')}>{activity.map((x) => <Row key={x.date} Icon={x.type === 'payment' ? CheckCircle2 : FileText} title={t(x.type === 'payment' ? 'a2' : 'a1')}><span className="mut">{date(x.date)}</span></Row>)}</Card>
      </div>

      <div className={cls(1)}>
        <div className="card hero slim"><div>{online}<h2>{t('i_t')}</h2>{button(router, t('i_rs'), Router)}</div></div>
        <div className="card gap stats">{[['i_dl', net.down + ' Mbps'], ['i_ul', net.up + ' Mbps'], ['i_pg', net.ping + ' ms']].map(([k, v]) => <div key={k}><div className="mut">{t(k)}</div><div className="big">{v}</div></div>)}</div>
        <Card title={t('i_dev')}>{devices.map((d) => <Row key={d.name} Icon={DEVICES[d.type] ?? Smartphone} title={d.name}><span className="st">{t('live')}</span></Row>)}</Card>
        <Card title={t('i_wifi')}><p className="mut" dir="ltr">{net.ssid}</p></Card>
      </div>

      <div className={cls(2)}>
        <div className="card hero slim"><div>
          <h2>{t('b_t')}</h2><div className="big">{money(bill.amount)}</div>
          {bill.status === 'paid' ? <span className="badge">{t('b_paid')}</span> : button(pay, t('b_pay'), CreditCard)}
        </div></div>
        <Card title={t('b_hist')}>{invoices.map((x) => <Row key={x.month} Icon={FileText} title={date(x.month + '-01', { month: 'long', year: 'numeric' })}><span>{money(x.amount)}</span>{status(x.status)}</Row>)}</Card>
        <Card title={t('b_m')}><Row Icon={CreditCard} title={<span dir="ltr">{bill.card}</span>} /></Card>
      </div>

      <div className={cls(3)}>
        <div className="card hero slim"><div>
          <h2>{t('s_t')}</h2>
          <button className="btn" onClick={() => openAssistant('chat')}><MessageSquare size={16} />{t('s_chat')}</button>{' '}
          <button className="btn" onClick={() => openAssistant('voice')}><Phone size={16} />{t('s_call')}</button>
        </div></div>
        <Card title={t('s_faq')}>{faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</Card>
      </div>
    </section>
  )
}
