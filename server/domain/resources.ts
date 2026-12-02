import type { CatalogItem } from '@prisma/client'

export type MaterialPick = {
  catalogItemId: string
  title: string
  kind: string
  url: string
  blurb: string
  source: string
  score: number
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((part) => part.length > 2)
}

export function matchCatalog(
  topicTitle: string,
  catalog: CatalogItem[],
  limit = 3,
): MaterialPick[] {
  const needle = new Set(tokens(topicTitle))
  const scored = catalog.map((item) => {
    const hay = new Set(tokens(`${item.title} ${item.keywords} ${item.kind}`))
    let score = 0
    for (const token of needle) {
      if (hay.has(token)) score += 3
      for (const word of hay) {
        if (word.includes(token) || token.includes(word)) score += 1
      }
    }
    if (item.kind === 'reading') score += 0.3
    if (item.kind === 'video') score += 0.2
    if (item.kind === 'practice') score += 0.1
    return { item, score }
  })

  const kinds = new Set<string>()
  const picks: MaterialPick[] = []
  for (const row of scored.sort((a, b) => b.score - a.score)) {
    if (row.score <= 0) continue
    if (kinds.has(row.item.kind) && picks.length >= 2) continue
    kinds.add(row.item.kind)
    picks.push({
      catalogItemId: row.item.id,
      title: row.item.title,
      kind: row.item.kind,
      url: row.item.url,
      blurb: row.item.blurb,
      source: row.item.source,
      score: row.score,
    })
    if (picks.length >= limit) break
  }

  if (picks.length === 0) {
    return scored.slice(0, limit).map(({ item, score }) => ({
      catalogItemId: item.id,
      title: item.title,
      kind: item.kind,
      url: item.url,
      blurb: item.blurb,
      source: item.source,
      score,
    }))
  }
  return picks
}
