import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useRef, type RefObject } from 'react'

gsap.registerPlugin(useGSAP)

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useStageIntro(root: RefObject<HTMLElement | null>) {
  useGSAP(() => {
    if (!root.current || prefersReducedMotion()) return
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } })
    tl.from('.nav-row > *', { y: -18, opacity: 0, duration: 0.55, stagger: 0.06 }, 0)
      .from('.calendar-head .eyebrow', { y: 12, opacity: 0, duration: 0.4 }, 0.1)
      .from('.title-mask > span > span', { yPercent: 110, duration: 0.85, stagger: 0.05, ease: 'power4.out' }, 0.15)
      .from('.path-lede, .daily-pulse', { opacity: 0, y: 14, duration: 0.45, stagger: 0.08 }, 0.3)
      .from('.day-chip', { opacity: 0, y: 10, duration: 0.3, stagger: 0.04 }, 0.38)
      .from('.station, .empty-path', {
        opacity: 0,
        y: 22,
        scale: 0.98,
        duration: 0.45,
        stagger: { each: 0.06, from: 'start' },
      }, 0.4)
      .from('.agent', { x: 48, opacity: 0, duration: 0.7, ease: 'power3.out' }, 0.2)
      .from('.agent-head > *', { y: 14, opacity: 0, duration: 0.4, stagger: 0.05 }, 0.45)
      .from('.agent-suggest button', { y: 16, opacity: 0, duration: 0.35, stagger: 0.06 }, 0.55)
  }, { scope: root })
}

export function usePointerField(target: RefObject<HTMLElement | null>) {
  const frame = useRef(0)

  useGSAP(() => {
    const node = target.current
    if (!node || prefersReducedMotion()) return

    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame.current)
      frame.current = requestAnimationFrame(() => {
        const rect = node.getBoundingClientRect()
        const x = ((event.clientX - rect.left) / rect.width) * 100
        const y = ((event.clientY - rect.top) / rect.height) * 100
        node.style.setProperty('--mx', `${x}%`)
        node.style.setProperty('--my', `${y}%`)
      })
    }

    node.addEventListener('pointermove', onMove)
    return () => {
      cancelAnimationFrame(frame.current)
      node.removeEventListener('pointermove', onMove)
    }
  }, { scope: target })
}
