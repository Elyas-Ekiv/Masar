export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#152028" stroke="#9fd400" strokeWidth="1.2" />
      <path
        d="M6.5 23c5-.8 7.2-8.6 10.6-8.6 2.4 0 3.6 4.2 8.4 3.2"
        fill="none"
        stroke="#9fd400"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="24.2" cy="9.2" r="2" fill="#0f766e" />
    </svg>
  )
}

export function IconCheck() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5 9.2 17 19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function IconPlus() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function IconMinus() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function IconClose() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

export function IconPaperclip() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M8.5 12.5 14 7a3.2 3.2 0 1 1 4.5 4.5l-7.2 7.2a4.5 4.5 0 0 1-6.4-6.4L12 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

type KindIconProps = { kind: 'book' | 'article' | 'paper' | 'video' | 'course' }

export function KindGlyph({ kind }: KindIconProps) {
  if (kind === 'video') {
    return (
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 6.5v11l10-5.5-10-5.5Z" fill="currentColor" />
      </svg>
    )
  }
  if (kind === 'course') {
    return (
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 9.5 12 5l9 4.5L12 14 3 9.5Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M7 12.2V16c1.6 1.3 3.2 2 5 2s3.4-.7 5-2v-3.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    )
  }
  if (kind === 'book') {
    return (
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 5.5h10.5A2.5 2.5 0 0 1 18 8v11H7.5A2.5 2.5 0 0 0 5 16.5v-11Z" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="M5 16.5A2.5 2.5 0 0 1 7.5 14H18" fill="none" stroke="currentColor" strokeWidth="1.7" />
      </svg>
    )
  }
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5h8.5L19 8v11.5H7v-15Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M15 4.8V8h3.2M9 12h6M9 15.5h4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}
