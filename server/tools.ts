export const MASAR_TOOLS = [
  {
    name: 'generate_plan',
    description: 'Generate a timed study path of stations for the week from topics, mastery, deadlines, and free evenings. Attaches catalog materials to each station.',
    input_schema: { type: 'object', additionalProperties: false, properties: {} },
  },
  {
    name: 'replan',
    description: 'Redistribute remaining study work after check-ins. Raises mastery for finished stations, then rebuilds the path and re-attaches materials.',
    input_schema: { type: 'object', additionalProperties: false, properties: {} },
  },
  {
    name: 'check_in',
    description: 'Mark a station done, skipped, or planned again.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['stationId', 'status'],
      properties: {
        stationId: { type: 'string' },
        status: { type: 'string', enum: ['done', 'skipped', 'planned'] },
      },
    },
  },
  {
    name: 'update_profile',
    description: 'Edit the student profile: name, planning horizon days, block length, or weekly availability minutes (Sun=0 … Sat=6).',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        name: { type: 'string' },
        horizonDays: { type: 'integer', minimum: 3, maximum: 21 },
        blockMinutes: { type: 'integer', minimum: 25, maximum: 120 },
        availability: {
          type: 'array',
          items: { type: 'integer', minimum: 0, maximum: 480 },
          minItems: 7,
          maxItems: 7,
        },
      },
    },
  },
  {
    name: 'upsert_topic',
    description: 'Add or update a topic with mastery 0–100, deadline YYYY-MM-DD, and weight 1–10.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'mastery', 'deadline', 'weight'],
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        mastery: { type: 'integer', minimum: 0, maximum: 100 },
        deadline: { type: 'string' },
        weight: { type: 'integer', minimum: 1, maximum: 10 },
      },
    },
  },
  {
    name: 'find_resources',
    description: 'Return 1–3 curated catalog materials for a topic via keyword match. Never invent URLs.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['topic'],
      properties: { topic: { type: 'string' } },
    },
  },
  {
    name: 'explain_plan',
    description: 'Summarize the current study path and attached materials.',
    input_schema: { type: 'object', additionalProperties: false, properties: {} },
  },
] as const

export type ToolName = (typeof MASAR_TOOLS)[number]['name']

export function isAllowlistedTool(name: string): name is ToolName {
  return MASAR_TOOLS.some((tool) => tool.name === name)
}
