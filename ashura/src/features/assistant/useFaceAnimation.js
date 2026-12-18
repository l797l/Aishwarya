import { useEffect } from 'react'

export const MOODS = { happy:{smile:.75,brow:.2,worry:0,tilt:0,eye:1}, excited:{smile:1,brow:1,worry:0,tilt:-5,eye:1.2}, calm:{smile:.35,brow:-.1,worry:0,tilt:3,eye:.8}, concerned:{smile:.05,brow:.5,worry:1,tilt:7,eye:1}, serious:{smile:.1,brow:-.7,worry:-.7,tilt:0,eye:.85} }

export const createFaceState = () => {
  const S = { side: 0, look: 0, open: 0, smile: .7, brow: .2, worry: 0, tilt: 0, eye: 1, bob: 0 }
  return { S, T: { ...S }, speaking: false, vol: 0 }
}

// حركات عشوائية وهي ساكتة
const IDLE = [{}, { side: -1 }, { side: 1 }, { wink: true, smile: 1, tilt: 6 }, { smile: 1, eye: .35, tilt: -5 }, { brow: 1, eye: 1.25 }, { tilt: 8 }]

export function useFaceAnimation(r, waveRef) {
  useEffect(() => {
    let raf, blink = 0, nextBlink = 0, nextAct = 0, act = {}
    const loop = (ts) => {
      const d = ts / 1000, { S, T, speaking, listening, thinking, vol } = r
      const idle = !speaking && !listening && !thinking && !r.keepMood
      if (ts > nextAct) { nextAct = ts + 2200 + Math.random()*2000; act = IDLE[Math.floor(Math.random()*IDLE.length)] }
      const { wink, ...pose } = idle ? act : {}
      if (!r.keepMood) Object.assign(T, { smile: .75, brow: .2, worry: 0, tilt: 0, eye: 1, side: 0, look: 0 }, pose)
      if (listening) Object.assign(T, { smile: .5, brow: .6, tilt: 7, eye: 1.2 })
      if (thinking) Object.assign(T, { smile: .05, brow: .6, tilt: 7 + Math.sin(d*2)*3, eye: .9, look: 1, side: 1 })
      // وقت الكلام: وجه ثابت والحركة بالشفايف فقط
      T.open = speaking ? .12 + .5 * Math.abs(Math.sin(d*11) * Math.sin(d*4.3+1)) : Math.min(.25, vol*2.2)
      T.bob = speaking ? 0 : Math.sin(d*1.6)*1.5
      for (const k in S) S[k] += (T[k]-S[k]) * (k === 'open' ? .4 : .12)
      if (ts > nextBlink) { nextBlink = ts + 3000 + Math.random()*2500; blink = 1 }
      blink = Math.max(0, blink - .12)
      document.querySelectorAll('.face').forEach((f) => {
        const set = (sel, a, v) => f.querySelector(sel).setAttribute(a, v)
        const cy = 128 - S.smile*9, tc = cy + S.smile*24 + 2, bc = tc + S.open*46
        set('.mo', 'd', `M78 ${cy}Q100 ${tc} 122 ${cy}Q100 ${bc} 78 ${cy}Z`)
        const by = 66 - S.brow*8, i = S.worry*7, o = S.worry*3
        set('.bl', 'd', `M58 ${by+o+2}Q72 ${by-6-i/2} 88 ${by-i}`)
        set('.br', 'd', `M142 ${by+o+2}Q128 ${by-6-i/2} 112 ${by-i}`)
        f.classList.toggle('thinking', !!thinking)
        for (const [eye, lash, x, dir, shut] of [['.el', '.ll', 72, -1, false], ['.er', '.lr', 128, 1, wink]]) {
          const ex = x + S.side*6, ey = 92 - S.look*7, ry = shut ? 1 : Math.max(.6, 10*S.eye*(1-blink)), top = ey - ry
          set(eye, 'cx', ex); set(eye, 'cy', ey); set(eye, 'ry', ry)
          set(lash, 'd', `M${ex+dir*6} ${top+3}l${dir*8} -5M${ex+dir*2} ${top}l${dir*4} -7`)
        }
        set('.g', 'transform', `translate(0 ${S.bob}) rotate(${S.tilt} 100 110)`)
      })
      waveRef?.current?.childNodes.forEach((b, i) => {
        b.style.height = 4 + Math.min(22, listening ? 6 + 10*Math.abs(Math.sin(d*5+i)) : speaking ? 14*Math.abs(Math.sin(d*8+i)) : 0) + 'px'
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
}
