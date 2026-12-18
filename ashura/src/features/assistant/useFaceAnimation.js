import { useEffect } from 'react'

// pose: وضع إجباري (sad, nervous, shy...). وإذا null يختار المحرك حسب الحالة
export const createFaceState = () => ({ pose: null, speaking: false, listening: false, thinking: false, vol: 0 })

const IDLE = ['happy', 'happy', 'wink', 'shy', 'playful', 'happy'] // أغلب الوقت مبتسمة

export function useFaceAnimation(r, waveRef) {
  useEffect(() => {
    let raf, nextIdle = 0, idle = 'happy'
    const loop = (ts) => {
      const d = ts / 1000
      if (ts > nextIdle) { nextIdle = ts + 2800 + Math.random() * 2600; idle = IDLE[Math.floor(Math.random() * IDLE.length)] }
      const pose = r.pose || (r.thinking ? 'thinking' : r.speaking ? 'speaking' : r.listening ? 'listening' : idle)

      // حركة خفيفة حسب الحالة
      let y = Math.sin(d * 1.6) * 1.2, rot = Math.sin(d * 0.8) * 1.2, scale = 1
      if (pose === 'speaking') { const k = Math.abs(Math.sin(d * 9) * Math.sin(d * 3.1)); y = -2.5 * k; scale = 1 + 0.025 * k; rot = 0 }
      else if (pose === 'thinking') rot = Math.sin(d * 1.4) * 3
      else if (pose === 'listening') rot = 3 + Math.sin(d * 1.1)
      else if (pose === 'nervous') rot = Math.sin(d * 28) * 1.1

      document.querySelectorAll('.face').forEach((f) => {
        if (f.dataset.pose !== pose) {
          f.dataset.pose = pose
          f.querySelectorAll('img').forEach((img) => img.classList.toggle('on', img.dataset.p === pose))
        }
        f.firstChild.style.transform = `translateY(${y}%) rotate(${rot}deg) scale(${scale})`
      })

      waveRef?.current?.childNodes.forEach((b, i) => {
        const h = r.listening ? 6 + 10 * Math.abs(Math.sin(d * 5 + i)) : r.speaking ? 14 * Math.abs(Math.sin(d * 8 + i)) : 0
        b.style.height = 4 + Math.min(22, h) + 'px'
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
}
