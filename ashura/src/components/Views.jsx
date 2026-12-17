import { useState } from 'react'
import Face from './Face.jsx'
import { testSpeed, payBill, restartRouter } from '../services/api.js'

const Online = ({ t }) => <span className="badge"><span className="dot" /><span>{t('online')}</span></span>
const Card = ({ children }) => <div className="card" style={{ marginTop: 16 }}>{children}</div>
const Row = ({ icon, title, sub, children }) => (
  <div className="act"><span>{icon}</span><div><b>{title}</b>{sub && <span className="mut">{sub}</span>}</div>{children}</div>
)

export default function Views({ t, view, openAssistant }) {
  const [speed, setSpeed] = useState('chk')
  const [paid, setPaid] = useState(false)
  const [restarted, setRestarted] = useState(false)
  const cls = (i) => 'view' + (view === i ? ' on' : '')
  const hero = { minHeight: 140 }

  return (
    <section>
      <div className={cls(0)}>
        <div className="card hero">
          <div style={{ flex: 1, minWidth: 220 }}>
            <Online t={t} />
            <h2>{t('onT')}</h2><p>{t('onS')}</p>
            <button className="btn" onClick={async () => { setSpeed(null); await testSpeed(); setSpeed('speed') }}>{t('spd')}</button>
            <span className="lnk">{speed ? t(speed) : '…'}</span>
          </div>
          <div className="stage">
            <svg className="orbit" viewBox="0 0 210 210">
              <circle cx="105" cy="105" r="100" fill="none" stroke="#2a7d68" strokeDasharray="3 7" />
              <circle cx="105" cy="105" r="82" fill="none" stroke="#1f6a58" />
              <circle cx="105" cy="5" r="4" fill="#6ee7b7" />
            </svg>
            <Face style={{ position: 'absolute', inset: 18 }} />
          </div>
        </div>
        <div className="two">
          {[['plan','active','','planV','planS','vp'], ['bill','due',' w','billV','billS','vb']].map(([a, b, w, c, d, e]) => (
            <div className="card" key={a}>
              <div className="row"><span className="mut">{t(a)}</span><span className={'st' + w}>{t(b)}</span></div>
              <div className="big">{t(c)}</div><div className="mut">{t(d)}</div><a className="more">{t(e)}</a>
            </div>
          ))}
        </div>
        <Card>
          <div className="row"><b>{t('rec')}</b><a className="more" style={{ margin: 0 }}>{t('all')}</a></div>
          <Row icon="🧾" title={t('a1')} sub={t('a1s')}><span className="mut">{t('d1')}</span></Row>
          <Row icon="✅" title={t('a2')} sub={t('a2s')}><span className="mut">{t('d2')}</span></Row>
        </Card>
      </div>

      <div className={cls(1)}>
        <div className="card hero" style={hero}><div>
          <Online t={t} />
          <h2>{t('i_t')}</h2><p>{t('onS')}</p>
          <button className="btn" onClick={async () => { await restartRouter(); setRestarted(true) }}>{t(restarted ? 'rs_done' : 'i_rs')}</button>
        </div></div>
        <div className="stats">
          {['i_dl','i_ul','i_pg'].map((k) => <div className="card" key={k}><div className="mut">{t(k)}</div><div className="big">{t(k + 'v')}</div></div>)}
        </div>
        <Card>
          <b>{t('i_dev')}</b>
          {[['📱','d_a'], ['💻','d_b'], ['📺','d_c'], ['📲','d_d']].map(([i, k]) => <Row key={k} icon={i} title={t(k)}><span className="st">{t('live')}</span></Row>)}
        </Card>
        <Card><b>{t('i_wifi')}</b><p className="mut">{t('i_ssid')}</p></Card>
      </div>

      <div className={cls(2)}>
        <div className="card hero" style={hero}><div>
          <h2>{t('b_t')}</h2><p>{t('billS')}</p><div className="big">{t('billV')}</div>
          <button className="btn" onClick={async () => { await payBill(); setPaid(true) }}>{t(paid ? 'b_paid' : 'b_pay')}</button>
        </div></div>
        <Card>
          <b>{t('b_hist')}</b>
          {['m12','m11','m10'].map((m, i) => (
            <Row key={m} icon="🧾" title={t(m)}><span>{t('billV')}</span><span className={i ? 'st' : 'st w'}>{t(i ? 's_paid' : 'due')}</span></Row>
          ))}
        </Card>
        <Card><div className="row"><b>{t('b_m')}</b><span>{t('b_card')}</span></div></Card>
      </div>

      <div className={cls(3)}>
        <div className="card hero" style={hero}><div>
          <h2>{t('s_t')}</h2>
          <button className="btn" onClick={() => openAssistant('chat')}>{t('s_chat')}</button>{' '}
          <button className="btn" onClick={() => openAssistant('voice')}>{t('s_call')}</button>
        </div></div>
        <Card>
          <b>{t('s_faq')}</b>
          {[1,2,3].map((n) => <details key={n}><summary>{t('q_' + n)}</summary><p>{t('a_' + n)}</p></details>)}
        </Card>
      </div>
    </section>
  )
}
