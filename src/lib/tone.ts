const TONES = [
  { bg: 'rgba(214, 255, 63, 0.16)', ink: '#e8ff8a', bar: '#d6ff3f' },
  { bg: 'rgba(94, 234, 212, 0.14)', ink: '#9ff5e4', bar: '#5eead4' },
  { bg: 'rgba(251, 146, 60, 0.16)', ink: '#fdba74', bar: '#fb923c' },
  { bg: 'rgba(125, 211, 252, 0.14)', ink: '#bae6fd', bar: '#7dd3fc' },
  { bg: 'rgba(244, 114, 182, 0.14)', ink: '#f9a8d4', bar: '#f472b6' },
] as const

export function topicTone(id: string) {
  let n = 0
  for (let i = 0; i < id.length; i += 1) n += id.charCodeAt(i)
  return TONES[n % TONES.length] ?? TONES[0]
}
