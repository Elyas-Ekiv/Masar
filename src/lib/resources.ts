import type { ResourceHit, ResourceKind } from '../types.ts'

export type ResourceBundle = {
  books: ResourceHit[]
  readings: ResourceHit[]
  note: string | null
}

export function catalogueQuery(title: string): string {
  const cleaned = title
    .replace(/\b(essay|essays|revision|midterm|final|finals|homework|assignment|exam|exams|quiz|coursework)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.length >= 3 ? cleaned : title.trim()
}

export function studyLinks(query: string): ResourceHit[] {
  const term = query.trim() || 'study skills'
  const encoded = encodeURIComponent(term)
  const lecture = encodeURIComponent(`${term} lecture`)
  return [
    {
      id: `youtube:${term}`,
      kind: 'video',
      title: `${term} lectures`,
      source: 'YouTube',
      url: `https://www.youtube.com/results?search_query=${lecture}`,
      blurb: 'Lecture videos and worked examples.',
    },
    {
      id: `khan:${term}`,
      kind: 'course',
      title: `${term} on Khan Academy`,
      source: 'Khan Academy',
      url: `https://www.khanacademy.org/search?page_search_query=${encoded}`,
      blurb: 'Short lessons and practice.',
    },
    {
      id: `mit:${term}`,
      kind: 'course',
      title: `${term} on MIT OpenCourseWare`,
      source: 'MIT OpenCourseWare',
      url: `https://ocw.mit.edu/search/?q=${encoded}`,
      blurb: 'Course notes, assignments, and exams.',
    },
    {
      id: `coursera:${term}`,
      kind: 'course',
      title: `${term} on Coursera`,
      source: 'Coursera',
      url: `https://www.coursera.org/search?query=${encoded}`,
      blurb: 'Full courses from universities.',
    },
    {
      id: `openstax:${term}`,
      kind: 'book',
      title: `${term} on OpenStax`,
      source: 'OpenStax',
      url: `https://openstax.org/search?q=${encoded}`,
      blurb: 'Free peer-reviewed textbooks.',
    },
  ]
}

export function kindFromUrl(url: string): ResourceKind {
  const host = new URL(url).hostname
  if (host.includes('youtube.com') || host.includes('youtu.be') || host.includes('vimeo.com')) return 'video'
  if (
    host.includes('coursera.org') ||
    host.includes('khanacademy.org') ||
    host.includes('ocw.mit.edu') ||
    host.includes('edx.org')
  ) {
    return 'course'
  }
  if (host.includes('openlibrary.org') || host.includes('books.google') || host.includes('openstax.org')) {
    return 'book'
  }
  return 'article'
}

export async function findResources(query: string, signal: AbortSignal): Promise<ResourceBundle> {
  const term = query.trim()
  if (term.length < 2) return { books: [], readings: [], note: null }

  try {
    const [library, archive, wiki, alex] = await Promise.allSettled([
      openLibrary(term, signal),
      archiveTexts(term, signal),
      wikipedia(term, signal),
      openAlex(term, signal),
    ])

    const alexBooks = alex.status === 'fulfilled' ? alex.value.books : []
    const alexPapers = alex.status === 'fulfilled' ? alex.value.papers : []
    const books = preferRelevant(mergeHits([
      ...(library.status === 'fulfilled' ? library.value : []),
      ...(archive.status === 'fulfilled' ? archive.value : []),
      ...alexBooks,
    ]), term).slice(0, 5)
    const readings = preferRelevant(mergeHits([
      ...(wiki.status === 'fulfilled' ? wiki.value : []),
      ...alexPapers,
    ]), term).slice(0, 5)

    const booksFailed = library.status === 'rejected' && archive.status === 'rejected'
    const readingsFailed = wiki.status === 'rejected' && alex.status === 'rejected'
    let note: string | null = null
    if (booksFailed && readingsFailed) {
      note = 'Live catalogue search did not respond. Video and course links below still work.'
    } else if (booksFailed) {
      note = 'Library search did not respond. Articles and course links are still available.'
    } else if (readingsFailed) {
      note = 'Article search did not respond. Library results and course links are still available.'
    }

    return { books, readings, note }
  } catch {
    return {
      books: [],
      readings: [],
      note: 'Live catalogue search did not respond. Video and course links below still work.',
    }
  }
}

async function openLibrary(query: string, signal: AbortSignal): Promise<ResourceHit[]> {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=15&fields=key,title,author_name,first_publish_year,cover_i`
  const data = (await readJson(url, signal)) as { docs?: OpenLibraryDoc[] }
  return (data.docs ?? []).flatMap((doc) => {
    if (!doc.title || !doc.key) return []
    const cover = typeof doc.cover_i === 'number' ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : undefined
    return [{
      id: `ol:${doc.key}`,
      title: doc.title,
      kind: 'book' as const,
      url: `https://openlibrary.org${doc.key}`,
      source: 'Open Library',
      by: people(doc.author_name),
      meta: yearOf(doc.first_publish_year),
      cover,
    }]
  })
}

async function archiveTexts(query: string, signal: AbortSignal): Promise<ResourceHit[]> {
  const expression = `(${query}) AND mediatype:(texts)`
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(expression)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&rows=12&page=1&output=json`
  const data = (await readJson(url, signal)) as { response?: { docs?: ArchiveDoc[] } }
  return (data.response?.docs ?? []).flatMap((doc) => {
    if (!doc.identifier || !doc.title) return []
    return [{
      id: `ia:${doc.identifier}`,
      title: doc.title,
      kind: 'book' as const,
      url: `https://archive.org/details/${doc.identifier}`,
      source: 'Internet Archive',
      by: people(doc.creator),
      meta: yearOf(doc.year),
      cover: `https://archive.org/services/img/${doc.identifier}`,
    }]
  })
}

async function wikipedia(query: string, signal: AbortSignal): Promise<ResourceHit[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exchars=180&format=json&origin=*`
  const data = (await readJson(url, signal)) as {
    query?: { pages?: Record<string, WikiPage> }
  }
  const pages = Object.values(data.query?.pages ?? {})
  pages.sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  return pages.flatMap((page) => {
    if (!page.title || !page.fullurl) return []
    return [{
      id: `wiki:${page.pageid ?? page.title}`,
      title: page.title,
      kind: 'article' as const,
      url: page.fullurl,
      source: 'Wikipedia',
      blurb: page.extract ? clip(page.extract, 180) : undefined,
    }]
  })
}

async function openAlex(
  query: string,
  signal: AbortSignal,
): Promise<{ books: ResourceHit[]; papers: ResourceHit[] }> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=4&filter=open_access.is_oa:true`
  const data = (await readJson(url, signal)) as { results?: OpenAlexWork[] }
  const books: ResourceHit[] = []
  const papers: ResourceHit[] = []
  for (const work of data.results ?? []) {
    const title = work.display_name?.trim()
    const link = work.open_access?.oa_url || work.primary_location?.landing_page_url || work.id
    if (!title || !link) continue
    const hit: ResourceHit = {
      id: `alex:${work.id ?? title}`,
      title,
      kind: work.type === 'book' ? 'book' : 'paper',
      url: link,
      source: work.primary_location?.source?.display_name || 'OpenAlex',
      by: work.authorships?.[0]?.author?.display_name,
      meta: yearOf(work.publication_year),
    }
    if (work.type === 'book') books.push(hit)
    else papers.push(hit)
  }
  return { books, papers }
}

async function readJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(String(response.status))
  return response.json()
}

function preferRelevant(hits: ResourceHit[], query: string): ResourceHit[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 3)
  if (words.length === 0) return hits
  return hits
    .map((hit) => ({
      hit,
      score: words.reduce((sum, word) => sum + (hit.title.toLowerCase().includes(word) ? 1 : 0), 0),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.hit)
}

function mergeHits(hits: ResourceHit[]): ResourceHit[] {
  const merged: ResourceHit[] = []
  const index = new Map<string, number>()
  for (const hit of hits) {
    const key = hit.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    const at = index.get(key)
    if (at === undefined) {
      index.set(key, merged.length)
      merged.push(hit)
      continue
    }
    const current = merged[at]
    if (!current) continue
    if (!current.cover && hit.cover) merged[at] = { ...current, cover: hit.cover }
  }
  return merged
}

function people(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (!Array.isArray(value)) return undefined
  const names = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
  return names.length ? names.slice(0, 2).join(', ') : undefined
}

function yearOf(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'string' && value.trim()) return value.trim()
  return undefined
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 1).trimEnd()}…`
}

type OpenLibraryDoc = {
  key?: string
  title?: string
  author_name?: string[]
  first_publish_year?: number
  cover_i?: number
}

type ArchiveDoc = {
  identifier?: string
  title?: string
  creator?: string | string[]
  year?: string | number
}

type WikiPage = {
  pageid?: number
  title?: string
  index?: number
  extract?: string
  fullurl?: string
}

type OpenAlexWork = {
  id?: string
  display_name?: string
  type?: string
  publication_year?: number
  authorships?: Array<{ author?: { display_name?: string } }>
  primary_location?: { landing_page_url?: string | null; source?: { display_name?: string | null } | null }
  open_access?: { oa_url?: string | null }
}
