import { z } from 'zod'
import { japanese } from './n5/text'
import type { Item, UsageExample } from './pack'
import type { Activity } from './model'

// A slot is a list of aligned Japanese and English fragments. A fragment can
// include a whole object/verb pair, keeping verb forms and articles together.
const fragment = z
  .string()
  .trim()
  .min(1)
  .max(192)
  .regex(/^[^{}]+$/u)
const pair = z.tuple([fragment, fragment])
const template = z.strictObject({
  jp: z.string().trim().min(1).max(192),
  en: z.string().trim().min(1).max(96),
  slots: z.array(z.array(pair).min(2).max(10)).min(1).max(2),
})
export type Generator = z.infer<typeof template>
export const combinations = (g: Generator) => g.slots.reduce((n, slot) => n * slot.length, 1)

// Index the product directly. A practice round only needs the chosen wording,
// never a materialized deck or new proficiency keys for every combination.
export function phraseAt(g: Generator, index: number) {
  const values = g.slots.map((slot) => {
    const pair = slot[index % slot.length]
    index = Math.floor(index / slot.length)
    return pair
  })
  const fill = (line: string, side: 0 | 1) =>
    line.replace(/\{([01])\}/gu, (_, n) => values[Number(n)][side])
  const tiles = fill(g.jp, 0).split('|')
  const { jp, kana, readings } = japanese(tiles.join(''))
  const en = fill(g.en, 1)
  return {
    jp,
    kana,
    jpReadings: readings.length ? readings : undefined,
    en: en.charAt(0).toUpperCase() + en.slice(1),
    parts: tiles.map((s) => s.replace(/\[[ぁ-ゖァ-ヺー]+\]/gu, '')),
  }
}

const normalized = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s。、,.?!]+/gu, '')
function valid(g: Generator) {
  if (!g.slots.length || g.slots.length > 2 || g.slots.some((s) => s.length < 2 || s.length > 10))
    return false
  for (const text of [g.jp, g.en]) {
    const slots = text.match(/\{[01]\}/gu)?.sort()
    if (
      slots?.join('') !== (g.slots.length === 2 ? '{0}{1}' : '{0}') ||
      /[{}]/u.test(text.replace(/\{[01]\}/gu, ''))
    )
      return false
  }
  if (g.jp.split('|').some((s) => /[{}]/u.test(s) && !/^\{[01]\}$/u.test(s))) return false
  if (g.slots.some((s) => s.some(([jp, en]) => /[{}]/u.test(jp + en) || /[|[\]]/u.test(en))))
    return false
  const prompts = new Set<string>()
  const meanings = new Set<string>()
  const sounds = new Set<string>()
  try {
    for (let i = 0; i < combinations(g); i++) {
      const phrase = phraseAt(g, i)
      const { jp, kana, parts, en } = phrase
      if (
        jp.length > 96 ||
        kana.length > 96 ||
        en.length > 96 ||
        parts.length < 2 ||
        parts.length > 12 ||
        parts.join('') !== jp ||
        parts.some((s) => !/[\p{Script=Han}ぁ-ゖァ-ヺー]/u.test(s)) ||
        !/^[ぁ-ゖァ-ヺー・、。？！]+$/u.test(kana) ||
        !/[a-z]/i.test(en) ||
        /[|[\]]/u.test(en)
      )
        return false
      prompts.add(normalized(jp))
      meanings.add(normalized(en))
      sounds.add(normalized(kana))
    }
  } catch {
    // Unannotated kanji or malformed reading brackets in a pack.
    return false
  }
  return [prompts, meanings, sounds].every((s) => s.size === combinations(g))
}
export const generatorSchema = template.refine(
  valid,
  'Check slot references, readings, tiles and distinct translations.',
)

export function variation(item: Item, phrase: ReturnType<typeof phraseAt>): Item {
  // Authored wrong answers and alternate orders are specific to the original.
  return {
    ...item,
    ...phrase,
    choices: undefined,
    alternatives: undefined,
    alternativeParts: undefined,
  }
}

export function newPhrase(item: Item, previous?: string): Item | undefined {
  const g = item.generator
  if (!g) return
  const exclude = new Set(
    [item.jp, item.example, ...(item.examples ?? []).map((e) => e.example), previous ?? ''].map(
      normalized,
    ),
  )
  const count = combinations(g)
  const start = Math.floor(Math.random() * count)
  for (let i = 0; i < count; i++) {
    const phrase = phraseAt(g, (start + i) % count)
    if (exclude.has(normalized(phrase.jp))) continue
    return variation(item, phrase)
  }
}

export function asExample(phrase: Item): UsageExample {
  return {
    example: phrase.jp + (/[。？！]$/u.test(phrase.jp) ? '' : '。'),
    translation: phrase.en + (/[.?!]$/u.test(phrase.en) ? '' : '.'),
    readings: phrase.jpReadings,
  }
}
export function vary(activity: Activity): Activity {
  if (!activity.item.generator || activity.teach || activity.exercise || activity.skill !== 'Grammar')
    return activity
  return { ...activity, sentence: newPhrase(activity.item) }
}
