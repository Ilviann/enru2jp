import type { Item } from '../model'
import { linkExamples } from './cards'
import { dialogues } from './dialogues'
import { grammar } from './grammar'
import { moreKana } from './kana'
import { kanji } from './kanji'
import { spellings } from './spellings'
import { counting } from './counting'
import { time } from './time'
import { people } from './people'
import { pointing } from './pointing'
import { places } from './places'
import { food } from './food'
import { home } from './home'
import { school } from './school'
import { personalItems } from './personalItems'
import { nature } from './nature'
import { descriptionsList } from './descriptionsList'
import { verbs } from './verbs'
import { actions } from './actions'
import { communication } from './communication'
import { greetings } from './greetings'
import { connectors } from './connectors'
import { everyday } from './everyday'

// Rotate through short sets on a single subject so a learner sees verbs and
// phrases early, without having to finish an entire calendar or syllabary.
const topics = [
  greetings,
  pointing,
  counting,
  verbs,
  people,
  time,
  food,
  places,
  school,
  descriptionsList,
  communication,
  home,
  actions,
  personalItems,
  nature,
  connectors,
  everyday,
]

export function foundations(core: Item[], kana: Item[]): Item[] {
  const size = 5
  const rounds = Math.ceil(Math.max(...topics.map((topic) => topic.length)) / size)
  const drafts = Array.from({ length: rounds }, (_, i) =>
    topics.flatMap((topic) => topic.slice(i * size, (i + 1) * size)),
  ).flat()
  const words = linkExamples(drafts, [...core, ...grammar])
  for (const item of [...core, ...words]) {
    const forms = spellings[item.jp]?.filter((form) => form !== item.kana && form !== item.jp)
    if (forms?.length) item.alternatives = forms
  }
  const characters = kanji([...core, ...words])
  // Preserve the familiar opening sequence and the identities of all v2 cards.
  const intro = core
    .slice(0, 9)
    .flatMap((item, i) => (i % 3 === 0 ? [item, ...kana.slice((i / 3) * 2, (i / 3) * 2 + 2)] : [item]))
  const rest = core.slice(9)
  const symbols = kana.slice(6)
  const lessons = [
    { items: rest, perRound: 3 },
    { items: symbols, perRound: 2 },
    { items: words, perRound: size },
    { items: grammar, perRound: 1 },
    { items: characters, perRound: 1 },
    { items: moreKana, perRound: 1, start: Math.ceil(symbols.length / 2) },
    { items: dialogues, perRound: 1, every: 4 },
  ]
  const sections = Math.max(
    ...lessons.map(
      ({ items, perRound, start = 0, every = 1 }) => start + Math.ceil(items.length / perRound) * every,
    ),
  )
  return intro.concat(
    Array.from({ length: sections }, (_, i) =>
      lessons.flatMap(({ items, perRound, start = 0, every = 1 }) => {
        if (i < start || (i - start) % every) return []
        const offset = ((i - start) / every) * perRound
        return items.slice(offset, offset + perRound)
      }),
    ).flat(),
  )
}
