const TONES = [
  { bg: '#e7f2ec', ink: '#0a4a39', bar: '#0e6b52' },
  { bg: '#f6ebe3', ink: '#7a3424', bar: '#9d3b28' },
  { bg: '#f4efe0', ink: '#6a4a12', bar: '#c4a15a' },
  { bg: '#e8eef6', ink: '#2c4a6e', bar: '#3d5a80' },
  { bg: '#eee8f3', ink: '#4d3a62', bar: '#6b4c7a' },
] as const

export function topicTone(id: string) {
  let n = 0
  for (let i = 0; i < id.length; i += 1) n += id.charCodeAt(i)
  return TONES[n % TONES.length] ?? TONES[0]
}
