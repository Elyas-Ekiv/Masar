import { useRef, type ButtonHTMLAttributes, type MouseEvent } from 'react'
import { prefersReducedMotion } from '../hooks/useMotion.ts'

type MagneticButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  strength?: number
}

export function MagneticButton({
  strength = 0.35,
  children,
  className,
  onMouseMove,
  onMouseLeave,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null)

  function move(event: MouseEvent<HTMLButtonElement>) {
    onMouseMove?.(event)
    if (prefersReducedMotion() || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const y = event.clientY - rect.top - rect.height / 2
    ref.current.style.transform = `translate(${x * strength}px, ${y * strength}px)`
  }

  function leave(event: MouseEvent<HTMLButtonElement>) {
    onMouseLeave?.(event)
    if (ref.current) ref.current.style.transform = 'translate(0, 0)'
  }

  return (
    <button
      {...rest}
      ref={ref}
      className={className ? `magnetic ${className}` : 'magnetic'}
      onMouseMove={move}
      onMouseLeave={leave}
    >
      <span>{children}</span>
    </button>
  )
}
