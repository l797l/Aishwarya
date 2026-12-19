
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { CreditCard, CheckCircle2, FileText, Megaphone, MessageSquare, Package, Phone, Ticket } from 'lucide-react'
import Face from '../assistant/Face.jsx'
import { initials } from '../../utils.js'
import { payBill } from '../../services/portal.js'

const Card = ({ title, children }) => <div className="card gap">{title && <h3>{title}</h3>}{children}</div>
const Row = ({ Icon, title, children }) => <div className="act"><Icon size={18} aria-hidden="true" /><div>{title}</div>{children}</div>
const Bar = ({ used, limit }) => {
  const p = limit ? Math.min(100, (used / limit) * 100) : 0
  return <div className="bar"><i className={p > 90 ? 'hot' : ''} style={{ width: p + '%' }} /></div>
}
const TICKET = { open: 'st_open', in_progress: 'st_progress', closed: 'st_closed', resolved: 'st_closed' }

export default function Views({ user, t, lang, data, view, go, openAssistant }) {
  const client = useQueryClient()
  const pay = useMutation({
    mutationFn: () => payBill(data.bill?.id),
    onSuccess: () => { toast.success(t('b_paid')); return client.invalidateQueries({ queryKey: ['overview'] }) },
    onError: (e) => toast.error(t(e.message === '501' ? 'eGateway' : 'eServer')),
  })
  const { plan, bill, usage, network, activity, invoices, tickets, faq, plans = [] } = data
  const money = (n) => new Intl.NumberFormat(lang, { style: 'currency', currency: bill?.currency ?? 'IQD', currencyDisplay: 'name', maximumFractionDigits: 0 }).format(n)
  const date = (d, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(lang, o).format(new Date(d))
  const status = (s) => <span className={s === 'paid' ? 'st' : 'st w'}>{t(s === 'paid' ? 's_paid' : s === 'overdue' ? 's_overdue' : 'due')}</span>
  const suspended = plan?.status === 'suspended'
  const online = network.online
  const title = suspended ? t('suspended') : online ? t('onT') : t('net_bad')
  const badge = <span className="badge"><span className={'dot' + (online ? '' : ' off')} />{t(online ? 'online' : 'offline')}</span>
  // نص العطل من الداتابيس بلغة وحدة، فنعرض نص بلغة الواجهة مع اسم المنطقة
  const netText = network.outage ? t('net_bad') + (network.area ? ' — ' + network.area : '') : t('net_ok')
  const faqList = faq?.length ? faq : [1, 2, 3].map((n) => ({ q: t('q_' + n), a: t('a_' + n) }))
  const cls = (i) => 'view' + (view === i ? ' on' : '')

  return (
    <section>
      <div className={cls(0)}>
        <div className="card hero">
          <div className="hero-text">
            {badge}<h2>{title}</h2>
            <p>{usage ? `${usage.dataUsedGb} / ${usage.dataLimitGb} GB` : t('noPlan')}</p>
          </div>
          <div className="stage">
            <svg className="orbit" viewBox="0 0 210 210"><circle cx="105" cy="105" r="100" fill="none" stroke="#2a7d68" strokeDasharray="3 7" /><circle cx="105" cy="5" r="4" fill="#6ee7b7" /></svg>
            <Face style={{ position: 'absolute', inset: 18 }} />
          </div>
        </div>
        <div className="card profile">
          <span className="ini">{initials(data.account.name)}</span>
          <div className="who"><b>{data.account.name}</b><span className="mut" dir="ltr">{user?.email}</span></div>
          <dl>
            <div><dt>{t('phone')}</dt><dd dir="ltr">{data.account.phone}</dd></div>
            <div><dt>{t('accNo')}</dt><dd>{data.account.number}</dd></div>
            <div><dt>{t('plan')}</dt><dd>{plan ? plan.name : t('noPlan')}</dd></div>
            {plan && <div><dt>{t('p_price')}</dt><dd>{money(plan.price)}</dd></div>}
            {data.account.address && <div><dt>{t('p_address')}</dt><dd>{data.account.address}</dd></div>}
            {data.account.since && <div><dt>{t('p_since')}</dt><dd>{date(data.account.since, { month: 'long', year: 'numeric' })}</dd></div>}
          </dl>
        </div>
        <div className="two">
          <div className="card">
            <div className="row"><span className="mut">{t('plan')}</span>{plan && <span className={suspended ? 'st w' : 'st'}>{suspended ? t('suspended') : t('active')}</span>}</div>
            {plan ? <><div className="big">{plan.name}</div><div className="mut">{plan.dataLimitGb} GB · {plan.minutes} {t('u_min')} · {plan.sms} SMS</div>{plan.line && <div className="mut" dir="ltr">{plan.line}</div>}</> : <div className="mut">{t('noPlan')}</div>}
          </div>
          <div className="card">
            <div className="row"><span className="mut">{t('bill')}</span>{bill && status(bill.status)}</div>
            {bill ? <><div className="big">{money(bill.amount)}</div><div className="mut">{date(bill.dueDate)}</div><button className="more" onClick={() => go(2)}>{t('vb')}</button></> : <div className="mut">{t('noBill')}</div>}
          </div>
        </div>
        {plans.length > 0 && <Card title={t('plan')}>{plans.map((p) => (
          <Row key={p.id} Icon={Package} title={`${p.name} · ${p.dataLimitGb} GB · ${p.minutes} ${t('u_min')} · ${p.sms} SMS`}>
            <span>{money(p.price)}</span>{(plan?.id ? p.id === plan.id : p.name === plan?.name) && <span className="st">{t('active')}</span>}
          </Row>
        ))}<button className="more" onClick={() => openAssistant('chat')}>{t('s_chat')}</button></Card>}
        <Card title={t('rec')}>{activity.map((x, i) => <Row key={i} Icon={x.type === 'payment' ? CheckCircle2 : FileText} title={t(x.type === 'payment' ? 'a2' : 'a1')}><span className="mut">{date(x.date)}</span></Row>)}</Card>
      </div>

      <div className={cls(1)}>
        <div className="card hero slim"><div>{badge}<h2>{t('i_t')}</h2></div></div>
        {usage
          ? <div className="card gap stats">{[['u_data', usage.dataUsedGb, usage.dataLimitGb, ' GB'], ['u_min', usage.minutesUsed, usage.minutesLimit, ''], ['u_sms', usage.smsUsed, usage.smsLimit, '']].map(([k, used, limit, unit]) => (
              <div key={k}><div className="mut">{t(k)}</div><div className="big">{used}<small className="mut"> / {limit}{unit}</small></div><Bar used={used} limit={limit} /></div>
            ))}</div>
          : <Card><p className="mut">{t('noPlan')}</p></Card>}
        <Card title={t('net_t')}><p className="mut">{netText}</p></Card>
      </div>

      <div className={cls(2)}>
        <div className="card hero slim"><div>
          <h2>{t('b_t')}</h2>
          {bill ? <div className="big">{money(bill.amount)}</div> : <p>{t('noBill')}</p>}
          {bill && (bill.status === 'paid' ? <span className="badge">{t('b_paid')}</span>
            : <button className="btn" disabled={pay.isPending} onClick={() => pay.mutate()}><CreditCard size={16} />{pay.isPending ? t('loading') : t('b_pay')}</button>)}
        </div></div>
        <Card title={t('b_hist')}>{invoices.map((x) => <Row key={x.id} Icon={FileText} title={date(x.month + '-01', { month: 'long', year: 'numeric' })}><span>{money(x.amount)}</span>{status(x.status)}</Row>)}</Card>
      </div>

      <div className={cls(3)}>
        <div className="card hero slim"><div>
          <h2>{t('s_t')}</h2>
          <button className="btn" onClick={() => openAssistant('chat')}><MessageSquare size={16} />{t('s_chat')}</button>{' '}
          <button className="btn" onClick={() => openAssistant('voice')}><Phone size={16} />{t('s_call')}</button>
        </div></div>
        {tickets.length > 0 && <Card title={t('tk_t')}>{tickets.map((x) => (
          <Row key={x.kind + x.id} Icon={x.kind === 'complaint' ? Megaphone : Ticket} title={`${t('tk_' + x.kind)} #${x.id} · ${x.title}`}><span className={x.status === 'open' ? 'st w' : 'st'}>{t(TICKET[x.status])}</span></Row>
        ))}</Card>}
        <Card title={t('s_faq')}>{faqList.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</Card>
      </div>
    </section>
  )
}
