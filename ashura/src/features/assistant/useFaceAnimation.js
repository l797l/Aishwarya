import { useEffect } from 'react'

export const MOODS = { happy:{smile:.75,brow:.2,worry:0,tilt:0,eye:1}, excited:{smile:1,brow:1,worry:0,tilt:-5,eye:1.2}, calm:{smile:.35,brow:-.1,worry:0,tilt:3,eye:.8}, concerned:{smile:.05,brow:.5,worry:1,tilt:7,eye:1}, serious:{smile:.1,brow:-.7,worry:-.7,tilt:0,eye:.85} }

export const createFaceState = () => {
  const S = { look: 0, open: 0, smile: .7, brow: .2, worry: 0, tilt: 0, eye: 1, bob: 0 }
  return { S, T: { ...S }, speaking: false, vol: 0 }
}

export function useFaceAnimation(r, waveRef) {
  // حلقة تحريك الوجوه والموجة
  useEffect(() => {
    let raf, blink = 0, last = 0
    const loop = (ts) => {
      const d = ts / 1000, { S, T, speaking, vol } = r
      T.open = speaking ? .12 + .5 * Math.abs(Math.sin(d*11) * Math.sin(d*4.3+1)) : Math.min(.25, vol*2.2)
      T.bob = speaking ? Math.sin(d*9)*2 : Math.sin(d*1.6)*1.5
      T.look = r.thinking ? 1 : 0
      if (r.thinking) Object.assign(T, { open: 0, smile: .05, brow: .6, worry: 0, tilt: 7 + Math.sin(d*2)*3, eye: .9 })
      else if (!r.keepMood) Object.assign(T, { smile: .75, brow: .2, tilt: 0, eye: 1 })
      for (const k in S) S[k] += (T[k]-S[k]) * (k === 'open' ? .4 : .12)
      if (!last || ts - last > 3200 + Math.random()*2500) { last = ts; blink = 1 }
      blink = Math.max(0, blink - .12)
      document.querySelectorAll('.face').forEach((f) => {
        const set = (sel, a, v) => f.querySelector(sel).setAttribute(a, v)
        const cy = 124 - S.smile*11, tc = cy + S.smile*30 + 2, bc = tc + S.open*58
        set('.mo', 'd', `M68 ${cy}Q100 ${tc} 132 ${cy}Q100 ${bc} 68 ${cy}Z`)
        f.querySelector('.mo').style.fillOpacity = Math.min(1, S.open*5)
        const by = 62 - S.brow*9, i = S.worry*7, o = S.worry*3
        set('.bl', 'd', `M56 ${by+o}L88 ${by-i}`)
        set('.br', 'd', `M144 ${by+o}L112 ${by-i}`)
        const ry = Math.max(.6, 10*S.eye*(1-blink))
        f.classList.toggle('thinking', !!r.thinking)
        for (const [sel, x] of [['.el', 72], ['.er', 128]]) { set(sel, 'cx', x + S.look*6); set(sel, 'cy', 92 - S.look*7) }
        set('.el', 'ry', ry); set('.er', 'ry', ry)
        set('.g', 'transform', `translate(0 ${S.bob}) rotate(${S.tilt} 100 110)`)
      })
      waveRef?.current?.childNodes.forEach((b, i) => {
        b.style.height = 4 + Math.min(22, r.listening ? 6 + 10*Math.abs(Math.sin(d*5+i)) : speaking ? 14*Math.abs(Math.sin(d*8+i)) : vol*300*Math.abs(Math.sin(d*6+i*1.3))) + 'px'
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

}
