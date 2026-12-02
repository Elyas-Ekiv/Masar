import type { ReactNode } from 'react'
import { IconClose } from './Icons.tsx'

type SheetProps = {
  title?: string
  wide?: boolean
  onClose: () => void
  children: ReactNode
}

export function Sheet({ title, wide, onClose, children }: SheetProps) {
  return (
    <div className={wide ? 'sheet-root is-wide' : 'sheet-root'}>
      <button type="button" className="sheet-backdrop" aria-label="Close" onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-label={title ?? 'Details'}>
        <header className="sheet-head">
          {title ? <h2 id="sheet-title">{title}</h2> : <span />}
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <IconClose />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </aside>
    </div>
  )
}
