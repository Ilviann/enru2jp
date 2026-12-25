import type { Item } from '../model'
import { example, headword as parseHeadword } from './text'

// In the example columns, ~ inserts the annotated headword. Inflected words
// and exceptional readings are written out in full.
export type Card = [
  headword: string,
  meaning: string,
  note: string,
  main: string,
  second: string,
  third: string,
  context: string,
  prerequisite: string,
]
export type Draft = { item: Item; prerequisite: string }

// Related words share two substitution drills. The main and context sentences
// illustrate the individual word. @ is its English form within the drill.
type Drills = [one: string, two: string]
export type Member = [
  headword: string,
  meaning: string,
  form: string,
  note: string,
  main: string,
  context: string,
  prerequisite: string,
]
export function series(theme: string, drills: Drills, rows: Member[], domain?: string) {
  return words(
    theme,
    rows.map(([jp, en, form, note, main, context, requires]) => [
      jp,
      en,
      note,
      main,
      drills[0].replaceAll('@', form),
      drills[1].replaceAll('@', form),
      context,
      requires,
    ]),
    domain,
  )
}

export function words(theme: string, rows: Card[], domain = 'Everyday life'): Draft[] {
  return rows.map(([headword, en, note, main, second, third, context, prerequisite]) => {
    function sample(pair: string) {
      const [source, translation] = pair.split('|')
      return example(source.replaceAll('~', headword), translation)
    }
    const item: Item = {
      kind: 'word',
      domain,
      theme,
      ...parseHeadword(headword),
      en,
      note,
      ...sample(main),
      examples: [sample(second), sample(third), sample(context)],
    }
    return { item, prerequisite }
  })
}

export function linkExamples(drafts: Draft[], existing: Item[]) {
  const entries = [...existing, ...drafts.map((d) => d.item)]
  const patterns = new Set(existing.map((i) => i.pattern))
  const byName = new Map(entries.map((i) => [i.jp, i]))
  return drafts.map(({ item, prerequisite }) => {
    const extra = item.examples![2]
    if (patterns.has(prerequisite)) extra.requires = [{ pattern: prerequisite }]
    else {
      const entry = byName.get(prerequisite)
      if (!entry || entry === item)
        throw Error('Check example prerequisite for ' + item.jp + ' → ' + prerequisite)
      const { kind, jp, kana } = entry
      extra.requires = [{ kind, jp, kana }]
    }
    return item
  })
}
