import { clampWeight, priorityFromWeight } from './weight.ts'
import type { AgentMutation, Persisted, Topic } from '../types.ts'

export function applyMutations(state: Persisted, mutations: AgentMutation[], today: string): Persisted {
  let next = { ...state, topics: [...state.topics], availability: [...state.availability] }
  for (const mutation of mutations) next = applyOne(next, mutation, today)
  return next
}

function applyOne(state: Persisted, mutation: AgentMutation, today: string): Persisted {
  if (mutation.type === 'set_hours') {
    const availability = [...state.availability]
    for (const day of mutation.days) {
      if (day.weekday < 0 || day.weekday > 6) continue
      availability[day.weekday] = Math.min(8 * 60, Math.max(0, Math.round(day.minutes)))
    }
    return { ...state, availability }
  }
  if (mutation.type === 'add_topic') {
    const title = mutation.title.trim()
    if (!title) return state
    const weight = clampWeight(mutation.weight)
    const hours = Math.min(400, Math.max(0.5, mutation.hours))
    const topic: Topic = {
      id: crypto.randomUUID(),
      title,
      deadline: mutation.deadline || today,
      estimatedMinutes: Math.round(hours * 60),
      weight,
      priority: priorityFromWeight(weight),
      createdAt: new Date().toISOString(),
    }
    return { ...state, topics: [...state.topics, topic], selectedTopicId: topic.id }
  }
  if (mutation.type === 'set_weight') {
    return mapTopic(state, mutation.topic, (topic) => {
      const weight = clampWeight(mutation.weight)
      return { ...topic, weight, priority: priorityFromWeight(weight) }
    })
  }
  if (mutation.type === 'update_topic') {
    return mapTopic(state, mutation.topic, (topic) => ({
      ...topic,
      title: mutation.title?.trim() || topic.title,
      deadline: mutation.deadline || topic.deadline,
      estimatedMinutes: mutation.hours
        ? Math.round(Math.min(400, Math.max(0.5, mutation.hours)) * 60)
        : topic.estimatedMinutes,
    }))
  }
  if (mutation.type === 'remove_topic') {
    const match = findTopic(state.topics, mutation.topic)
    if (!match) return state
    return {
      ...state,
      topics: state.topics.filter((topic) => topic.id !== match.id),
      logs: state.logs.filter((log) => log.topicId !== match.id),
      pins: state.pins.filter((pin) => pin.topicId !== match.id),
      selectedTopicId: state.selectedTopicId === match.id ? null : state.selectedTopicId,
    }
  }
  return state
}

function mapTopic(state: Persisted, query: string, update: (topic: Topic) => Topic): Persisted {
  const match = findTopic(state.topics, query)
  if (!match) return state
  return {
    ...state,
    topics: state.topics.map((topic) => (topic.id === match.id ? update(topic) : topic)),
  }
}

export function findTopic(topics: Topic[], query: string): Topic | undefined {
  const needle = query.trim().toLowerCase()
  return topics.find((topic) => topic.id === query)
    ?? topics.find((topic) => topic.title.toLowerCase() === needle)
    ?? topics.find((topic) => topic.title.toLowerCase().includes(needle))
}
