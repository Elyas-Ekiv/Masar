import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const CATALOG = [
  {
    title: 'Organic Chemistry: Functional Groups',
    kind: 'reading',
    keywords: 'organic chemistry functional groups alkanes alkenes',
    url: 'https://openstax.org/books/organic-chemistry/pages/1-introduction',
    blurb: 'OpenStax chapter on naming and spotting common functional groups.',
    source: 'OpenStax',
  },
  {
    title: 'Khan Academy — Organic reactions',
    kind: 'video',
    keywords: 'organic chemistry reactions mechanisms video',
    url: 'https://www.khanacademy.org/science/organic-chemistry',
    blurb: 'Short videos that walk reaction mechanisms step by step.',
    source: 'Khan Academy',
  },
  {
    title: 'Functional group flash drills',
    kind: 'practice',
    keywords: 'organic chemistry practice quiz functional groups',
    url: 'https://www.khanacademy.org/science/organic-chemistry',
    blurb: 'Timed recognition practice for groups you still mix up.',
    source: 'Khan Academy',
  },
  {
    title: 'Linear Algebra Done Right — Ch. 1',
    kind: 'reading',
    keywords: 'linear algebra vectors spaces axler',
    url: 'https://linear.axler.net/',
    blurb: 'Clear reading on vector spaces without drowning in notation.',
    source: 'Axler',
  },
  {
    title: '3Blue1Brown — Essence of linear algebra',
    kind: 'video',
    keywords: 'linear algebra vectors matrices video geometric',
    url: 'https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab',
    blurb: 'Geometric intuition for matrices and transformations.',
    source: 'YouTube',
  },
  {
    title: 'MIT OCW 18.06 problem set warm-up',
    kind: 'practice',
    keywords: 'linear algebra practice problems mit matrices',
    url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/',
    blurb: 'A short set of matrix problems to lock in today’s block.',
    source: 'MIT OCW',
  },
  {
    title: 'Modernist literature overview',
    kind: 'reading',
    keywords: 'modernism modernist literature essay fiction poetry',
    url: 'https://en.wikipedia.org/wiki/Modernist_literature',
    blurb: 'Compact map of themes, writers, and formal experiments.',
    source: 'Wikipedia',
  },
  {
    title: 'Crash Course — Modernism',
    kind: 'video',
    keywords: 'modernism literature video crash course',
    url: 'https://www.youtube.com/results?search_query=crash+course+modernism+literature',
    blurb: 'Fast survey you can watch before drafting.',
    source: 'YouTube',
  },
  {
    title: 'Thesis paragraph practice — modernism',
    kind: 'practice',
    keywords: 'modernism essay practice thesis paragraph writing',
    url: 'https://owl.purdue.edu/owl/general_writing/academic_writing/index.html',
    blurb: 'Write one tight claim paragraph using tonight’s reading.',
    source: 'Purdue OWL',
  },
  {
    title: 'Cell biology — membranes',
    kind: 'reading',
    keywords: 'cell biology membrane transport biology',
    url: 'https://openstax.org/books/biology-2e/pages/5-introduction',
    blurb: 'OpenStax intro to membrane structure and transport.',
    source: 'OpenStax',
  },
  {
    title: 'Amoeba Sisters — cell transport',
    kind: 'video',
    keywords: 'cell biology transport video membrane',
    url: 'https://www.youtube.com/results?search_query=amoeba+sisters+cell+transport',
    blurb: 'Friendly video before you quiz yourself.',
    source: 'YouTube',
  },
  {
    title: 'Membrane transport practice set',
    kind: 'practice',
    keywords: 'cell biology practice quiz transport osmosis',
    url: 'https://www.khanacademy.org/science/biology',
    blurb: 'Quick checks on diffusion, osmosis, and active transport.',
    source: 'Khan Academy',
  },
] as const

async function main() {
  const force = process.argv.includes('--force')
  const existing = await prisma.student.count()
  if (existing > 0 && !force) {
    console.log('Database already seeded — skipping (pass --force to reset).')
    return
  }

  await prisma.stationMaterial.deleteMany()
  await prisma.station.deleteMany()
  await prisma.plan.deleteMany()
  await prisma.topic.deleteMany()
  await prisma.catalogItem.deleteMany()
  await prisma.student.deleteMany()

  await prisma.catalogItem.createMany({ data: [...CATALOG] })

  const today = new Date()
  const iso = (offset: number) => {
    const d = new Date(today)
    d.setDate(d.getDate() + offset)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  await prisma.student.create({
    data: {
      id: 'student-maya',
      name: 'Maya',
      horizonDays: 7,
      blockMinutes: 45,
      availability: JSON.stringify([0, 90, 90, 90, 90, 60, 150]),
      topics: {
        create: [
          {
            id: 'topic-organic',
            title: 'Organic chemistry',
            mastery: 35,
            deadline: iso(5),
            weight: 9,
          },
          {
            id: 'topic-algebra',
            title: 'Linear algebra',
            mastery: 55,
            deadline: iso(12),
            weight: 7,
          },
          {
            id: 'topic-modernism',
            title: 'Modernism essay',
            mastery: 25,
            deadline: iso(3),
            weight: 10,
          },
        ],
      },
    },
  })

  console.log('Seeded Maya, topics, and catalog.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
