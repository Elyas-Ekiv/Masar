export const MASAR_TOOLS = [
  {
    name: 'set_hours',
    description: 'Set how many minutes the student can study on given weekdays. weekday is 0=Sunday through 6=Saturday. Replaces those days only.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['days'],
      properties: {
        days: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['weekday', 'minutes'],
            properties: {
              weekday: { type: 'integer', minimum: 0, maximum: 6 },
              minutes: { type: 'integer', minimum: 0, maximum: 480 },
            },
          },
        },
      },
    },
  },
  {
    name: 'add_topic',
    description: 'Add a study topic with a deadline, hours needed, and significance weight from 1 (light) to 10 (this can fail the term).',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'deadline', 'hours', 'weight'],
      properties: {
        title: { type: 'string' },
        deadline: { type: 'string', description: 'ISO date YYYY-MM-DD' },
        hours: { type: 'number', minimum: 0.5, maximum: 400 },
        weight: { type: 'integer', minimum: 1, maximum: 10 },
      },
    },
  },
  {
    name: 'set_weight',
    description: 'Change how significant a topic is. Higher weight gets study time first.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['topic', 'weight'],
      properties: {
        topic: { type: 'string', description: 'Topic title or id' },
        weight: { type: 'integer', minimum: 1, maximum: 10 },
      },
    },
  },
  {
    name: 'update_topic',
    description: 'Update a topic title, deadline, or hours.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['topic'],
      properties: {
        topic: { type: 'string' },
        title: { type: 'string' },
        deadline: { type: 'string' },
        hours: { type: 'number' },
      },
    },
  },
  {
    name: 'remove_topic',
    description: 'Remove a topic from the plan.',
    input_schema: {
      type: 'object',
      additionalProperties: false,
      required: ['topic'],
      properties: { topic: { type: 'string' } },
    },
  },
] as const
