type MicButtonProps = {
  listening: boolean
  supported: boolean
  disabled?: boolean
  label?: string
  onClick: () => void
}

export function MicButton({ listening, supported, disabled, label, onClick }: MicButtonProps) {
  if (!supported) return null
  return (
    <button
      type="button"
      className={`mic-button${listening ? ' is-listening' : ''}`}
      aria-pressed={listening}
      aria-label={listening ? 'Stop listening' : (label ?? 'Speak')}
      title={listening ? 'Stop listening' : (label ?? 'Speak')}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="mic-icon">
        {listening ? (
          <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
        ) : (
          <>
            <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" fill="currentColor" />
            <path d="M5 11a7 7 0 0 0 14 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12 18v3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span>{listening ? 'Listening…' : 'Voice'}</span>
    </button>
  )
}
