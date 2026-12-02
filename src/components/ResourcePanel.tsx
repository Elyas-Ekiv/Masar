import { useEffect, useState, type FormEvent } from 'react'
import { deadlineLabel, formatMinutes, hoursToInput, parseHours } from '../lib/dates.ts'
import { clampWeight, priorityFromWeight } from '../lib/weight.ts'
import { catalogueQuery, findResources, kindFromUrl, studyLinks, type ResourceBundle } from '../lib/resources.ts'
import type { PinnedResource, ResourceHit, Topic, TopicSnapshot } from '../types.ts'
import { KindGlyph } from './Icons.tsx'

type ResourcePanelProps = {
  today: string
  topic: Topic | null
  snap: TopicSnapshot | null
  pins: PinnedResource[]
  onUpdate: (topic: Topic) => void
  onRemove: (id: string) => void
  onLog: (topicId: string, minutes: number) => void
  onTogglePin: (topicId: string, hit: ResourceHit) => void
  onShowTopics: () => void
}

export function ResourcePanel(props: ResourcePanelProps) {
  if (!props.topic || !props.snap) {
    return (
      <section className="panel" aria-labelledby="materials-heading">
        <div className="panel-head">
          <h2 id="materials-heading">A shelf for later</h2>
          <p>Library books, articles, videos, and course pages sit with the topic they belong to.</p>
        </div>
        <div className="empty">
          <p>Add a topic first. Masar will look up something to study with.</p>
          <button type="button" className="btn-secondary" onClick={props.onShowTopics}>New topic</button>
        </div>
      </section>
    )
  }

  return <TopicMaterials key={props.topic.id} {...props} topic={props.topic} snap={props.snap} />
}

function TopicMaterials({
  today,
  topic,
  snap,
  pins,
  onUpdate,
  onRemove,
  onLog,
  onTogglePin,
}: ResourcePanelProps & { topic: Topic; snap: TopicSnapshot }) {
  const [title, setTitle] = useState(topic.title)
  const [hours, setHours] = useState(() => hoursToInput(topic.estimatedMinutes))
  const [query, setQuery] = useState(() => catalogueQuery(topic.title))
  const [debounced, setDebounced] = useState(() => catalogueQuery(topic.title))
  const [bundle, setBundle] = useState<{ query: string; data: ResourceBundle } | null>(null)
  const [adding, setAdding] = useState(false)
  const [linkTitle, setLinkTitle] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (debounced.length < 2) return
    let cancelled = false
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10000)
    findResources(debounced, controller.signal).then((next) => {
      if (!cancelled) setBundle({ query: debounced, data: next })
    })
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [debounced])

  function patch(partial: Partial<Topic>) {
    const nextTitle = (partial.title ?? title).trim()
    onUpdate({ ...topic, ...partial, title: nextTitle || topic.title })
  }

  function commitTitle() {
    const next = title.trim()
    if (!next) {
      setTitle(topic.title)
      return
    }
    setQuery((current) => {
      const previous = topic.title.trim()
      const previousSearch = catalogueQuery(previous)
      if (current.trim() === previous || current.trim() === previousSearch) return catalogueQuery(next)
      return current
    })
    setTitle(next)
    patch({ title: next })
  }

  function commitHours() {
    const minutes = parseHours(hours)
    if (minutes === null) {
      setHours(hoursToInput(topic.estimatedMinutes))
      return
    }
    setHours(hoursToInput(minutes))
    patch({ estimatedMinutes: minutes })
  }

  function addLink(event: FormEvent) {
    event.preventDefault()
    const nextTitle = linkTitle.trim()
    let url: string
    try {
      const parsed = new URL(linkUrl.trim())
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('protocol')
      url = parsed.toString()
    } catch {
      setLinkError('Use a full http or https link.')
      return
    }
    if (!nextTitle) return
    onTogglePin(topic.id, {
      id: url,
      title: nextTitle,
      kind: kindFromUrl(url),
      url,
      source: new URL(url).hostname.replace(/^www\./, ''),
    })
    setLinkTitle('')
    setLinkUrl('')
    setLinkError('')
    setAdding(false)
  }

  const searchTerm = debounced.length >= 2 ? debounced : topic.title
  const links = studyLinks(searchTerm)
  const loading = debounced.length >= 2 && bundle?.query !== debounced
  const results = bundle?.query === debounced ? bundle.data : { books: [], readings: [], note: null }
  const added = (url: string) => pins.some((pin) => pin.url === url)
  const short = snap.risk && snap.risk.unscheduledMinutes > 0 ? snap.risk.unscheduledMinutes : 0

  return (
    <section className="panel" aria-labelledby="materials-heading">
      <div className="panel-head">
        <input
          className="title-input"
          aria-label="Topic title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitTitle()
            }
          }}
        />
        <p className="topic-summary">
          {snap.remaining <= 0
            ? `${formatMinutes(snap.done)} logged · finished`
            : `${formatMinutes(snap.planned)} planned · ${deadlineLabel(topic.deadline, today)}`}
          {short > 0 ? ` · short ${formatMinutes(short)}` : ''}
        </p>
      </div>

      <div className="editor">
        <label>
          Deadline
          <input
            type="date"
            value={topic.deadline}
            onChange={(event) => {
              if (event.target.value) patch({ deadline: event.target.value })
            }}
          />
        </label>
        <label>
          Hours needed
          <input
            type="number"
            min={0.5}
            max={400}
            step={0.5}
            inputMode="decimal"
            value={hours}
            onChange={(event) => setHours(event.target.value)}
            onBlur={commitHours}
          />
        </label>
        <label className="weight-field">
          Significance {topic.weight}/10
          <input
            type="range"
            min={1}
            max={10}
            value={topic.weight}
            onChange={(event) => {
              const weight = clampWeight(Number(event.target.value))
              patch({ weight, priority: priorityFromWeight(weight) })
            }}
          />
        </label>
      </div>

      <div className="log-row">
        <span>I studied</span>
        {[30, 45, 60].map((minutes) => (
          <button key={minutes} type="button" onClick={() => onLog(topic.id, minutes)}>
            {formatMinutes(minutes)}
          </button>
        ))}
        <button type="button" className="btn-danger" onClick={() => onRemove(topic.id)}>Remove topic</button>
      </div>

      <section className="section">
        <h3 className="kicker">Kept for this topic</h3>
        {pins.length === 0 ? (
          <p className="quiet">Add a book or a course below and it will show on each study session.</p>
        ) : (
          <ul className="pin-list">
            {pins.map((pin) => (
              <li key={pin.id}>
                <a href={pin.url} target="_blank" rel="noreferrer">{pin.title}</a>
                <span>{pin.source}</span>
                <button
                  type="button"
                  onClick={() => onTogglePin(topic.id, { ...pin, id: pin.url })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {adding ? (
          <form className="link-form" onSubmit={addLink}>
            <input
              value={linkTitle}
              onChange={(event) => setLinkTitle(event.target.value)}
              placeholder="Title"
              required
            />
            <input
              value={linkUrl}
              onChange={(event) => setLinkUrl(event.target.value)}
              placeholder="https://"
              type="url"
              required
            />
            <button className="btn-primary" type="submit">Add link</button>
            {linkError && <p className="form-error">{linkError}</p>}
          </form>
        ) : (
          <button type="button" className="text-button" onClick={() => setAdding(true)}>Add your own link</button>
        )}
      </section>

      <form
        className="search-form"
        onSubmit={(event) => {
          event.preventDefault()
          setDebounced(query.trim())
        }}
      >
        <label>
          Look up this topic
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Course name, textbook, or topic"
          />
        </label>
        <button className="btn-secondary" type="submit">Search</button>
      </form>

      {results.note && <p className="banner is-gold">{results.note}</p>}

      <section className="section">
        <h3 className="kicker">Articles and open readings</h3>
        {loading ? <Skeletons /> : results.readings.length === 0 ? (
          <p className="quiet">No articles came back for that search.</p>
        ) : (
          results.readings.map((hit) => (
            <HitRow key={hit.id} hit={hit} added={added(hit.url)} onToggle={() => onTogglePin(topic.id, hit)} />
          ))
        )}
      </section>

      <section className="section" aria-busy={loading}>
        <h3 className="kicker">Library</h3>
        {loading ? <Skeletons /> : results.books.length === 0 ? (
          <p className="quiet">No library matches with that name. Try the textbook title, or search Open Library below.</p>
        ) : (
          results.books.map((hit) => (
            <HitRow key={hit.id} hit={hit} added={added(hit.url)} onToggle={() => onTogglePin(topic.id, hit)} />
          ))
        )}
        <p className="more-links">
          <a href={`https://openlibrary.org/search?q=${encodeURIComponent(searchTerm)}`} target="_blank" rel="noreferrer">More on Open Library</a>
          <a href={`https://archive.org/search?query=${encodeURIComponent(searchTerm)}`} target="_blank" rel="noreferrer">Internet Archive</a>
        </p>
      </section>

      <section className="section">
        <h3 className="kicker">Videos and course materials</h3>
        {links.map((hit) => (
          <HitRow key={hit.id} hit={hit} added={added(hit.url)} onToggle={() => onTogglePin(topic.id, hit)} />
        ))}
      </section>
    </section>
  )
}

function HitRow({ hit, added, onToggle }: { hit: ResourceHit; added: boolean; onToggle: () => void }) {
  return (
    <article className="hit">
      {hit.cover ? <Cover src={hit.cover} title={hit.title} /> : (
        <span className={`kind-badge kind-${hit.kind}`} aria-hidden="true"><KindGlyph kind={hit.kind} /></span>
      )}
      <div className="hit-copy">
        <a className="hit-title" href={hit.url} target="_blank" rel="noreferrer">{hit.title}</a>
        <p className="hit-meta">{[hit.by, hit.source, hit.meta].filter(Boolean).join(' · ')}</p>
        {hit.blurb && <p className="blurb">{hit.blurb}</p>}
      </div>
      <button
        type="button"
        className={added ? 'btn-keep is-on' : 'btn-keep'}
        aria-pressed={added}
        aria-label={`${added ? 'Remove' : 'Add'} ${hit.title} for this topic`}
        onClick={onToggle}
      >
        {added ? 'Added' : 'Add'}
      </button>
    </article>
  )
}

function Cover({ src, title }: { src: string; title: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <span className="cover cover-fallback" aria-hidden="true">{title.slice(0, 1).toUpperCase()}</span>
  }
  return <img className="cover" alt="" src={src} onError={() => setFailed(true)} />
}

function Skeletons() {
  return (
    <div className="skeletons" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  )
}
