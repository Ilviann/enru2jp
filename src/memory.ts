import { toHiragana } from 'wanakana'
import { answers, shuffled } from './content'
import { combinations, newPhrase, phraseAt } from './generation'
import {
  choiceKey,
  due,
  identity,
  quizSize,
  type Item,
  type LibraryItem,
  type Profile,
  type Skill,
} from './model'

export const checks = {
  read: { name: 'Japanese to English', prompt: 'Choose the English translation', skill: 'Reading' },
  kanji: { name: 'Kanji meaning', prompt: 'What does this kanji mean?', skill: 'Reading' },
  kana: { name: 'Kana to romaji', prompt: 'Choose the romaji', skill: 'Reading' },
  translate: { name: 'English to Japanese', prompt: 'Choose the Japanese translation', skill: 'Recall' },
  transcribe: { name: 'Audio to Japanese', prompt: 'Which phrase did you hear?', skill: 'Listening' },
  listen: { name: 'Audio to English', prompt: 'Choose the English meaning', skill: 'Listening' },
} as const
export type Check = keyof typeof checks
export type Selection = Check | 'mixed'
export const kinds = Object.keys(checks) as Check[]
export const spoken = (kind: Check) => checks[kind].skill === 'Listening'
export const inJapanese = (kind: Check) => kind === 'translate' || kind === 'transcribe'
export type MemoryQuestion = {
  kind: Check
  source: LibraryItem
  item: Item
  answer: string
  options: { text: string; item?: Item }[]
}
const sound = (text: string) => choiceKey(toHiragana(text, { passRomaji: true }))
const english = (text: string) =>
  choiceKey(
    text
      .toLowerCase()
      .replace(/['’]m\b/gu, ' am')
      .replace(/['’]ll\b/gu, ' will')
      .replace(/['’]s\b/gu, ' is')
      .replace(/won['’]t\b/gu, 'will not')
      .replace(/n['’]t\b/gu, ' not')
      .replace(/\([^)]*\)/gu, ''),
  )
const forms = (item: Item) => [item.jp, item.kana, ...(item.alternatives ?? [])].map(sound)
const romaji = /^[a-z]+$/i

// Keep alternate romanizations (shi/si, chi/ti) out of the same question.
// Small kana and long-vowel labels are separate lessons, not romaji answers.
function kanaChoices(item: Item, pool: Item[]) {
  const size = item.optionCount ?? quizSize
  const keys = new Map<string, string>()
  function add(text: string) {
    if (!romaji.test(text) || keys.size === size) return
    const key = toHiragana(text.toLowerCase())
      .replaceAll('ぢ', 'じ')
      .replaceAll('づ', 'ず')
      .replaceAll('を', 'お')
    if (!keys.has(key)) keys.set(key, text)
  }
  add(item.en)
  item.choices?.forEach(add)
  const similar = pool.filter((i) => i.theme === item.theme)
  for (const candidate of [...shuffled(similar), ...shuffled(pool)]) {
    if (keys.size === size) break
    if (sound(candidate.jp) !== sound(item.jp)) add(candidate.en)
  }
  return shuffled([...keys.values()])
}

// Reserve both sides of each pair. A homophone is just as problematic for an
// audio prompt as two different spellings of a correct translation.
function phraseChoices(item: Item, pool: Item[], japanese: boolean) {
  const size = item.optionCount ?? quizSize
  const meanings = new Set<string>()
  const spellings = new Set<string>()
  const result: MemoryQuestion['options'] = []
  function add(candidate: Item) {
    const key = english(candidate.en)
    if (meanings.has(key)) return
    const keys = forms(candidate)
    if (keys.some((k) => spellings.has(k))) return
    meanings.add(key)
    keys.forEach((s) => spellings.add(s))
    result.push(japanese ? { text: candidate.jp, item: candidate } : { text: candidate.en })
  }
  add(item)
  // Parallel variations make the learner distinguish the noun, time, place
  // or verb instead of guessing from the length of an unrelated option.
  if (item.generator) {
    for (const index of shuffled(Array.from({ length: combinations(item.generator) }, (_, i) => i))) {
      if (result.length >= size) break
      add({ ...item, ...phraseAt(item.generator, index), alternatives: undefined })
    }
  }
  if (result.length < size) {
    const peers = shuffled(pool)
    for (const candidate of [
      ...peers.filter((i) => i.kind === item.kind && i.theme === item.theme),
      ...peers,
    ]) {
      if (result.length >= size) break
      add(candidate)
    }
  }
  return shuffled(result)
}

export function memoryQuestion(
  kind: Check,
  source: LibraryItem,
  pool: LibraryItem[],
  vary: boolean,
): MemoryQuestion {
  const symbol = kind === 'kanji' || kind === 'kana'
  const item = !symbol && vary ? (newPhrase(source) ?? source) : source
  const japanese = inJapanese(kind)
  const options = symbol
    ? (kind === 'kana' ? kanaChoices(item, pool) : answers(item, pool)).map((text) => ({ text }))
    : phraseChoices(item, pool, japanese)
  return { kind, source, item, answer: japanese ? item.jp : item.en, options }
}

function pick(items: LibraryItem[], profile: Profile, skill: Skill, fresh: boolean) {
  const now = Date.now()
  const buckets: LibraryItem[][] = [[], [], []]
  for (const item of items) {
    const summary = profile.get(item.key ?? identity(item))
    const stat = summary?.skills[skill]
    const bucket = !summary ? 2 : !stat || due(stat, now) || stat.score < 0.4 ? 0 : 1
    buckets[bucket].push(item)
  }
  const pool = (fresh && buckets[2].length ? buckets[2] : buckets.find((b) => b.length))!
  // Favor the introductory part of a pack until it has been practiced.
  const length = pool === buckets[2] && Math.random() < 0.8 ? Math.min(24, pool.length) : pool.length
  return pool[Math.floor(Math.random() * length)]
}

// Input is the resolved daily practice pool. No locked or higher-level content
// is pulled into the check, even as a distractor. A round stays fixed on save.
export function memoryRound(
  selection: Selection,
  items: LibraryItem[],
  profile: Profile,
  voice: boolean,
  last: MemoryQuestion[] = [],
) {
  const available = kinds.filter((k) => voice || !spoken(k))
  if (selection !== 'mixed' && !available.includes(selection)) return []
  const order = selection === 'mixed' ? shuffled(available) : Array<Check>(6).fill(selection)
  const kana = items.filter(
    (i) => i.kind === 'kana' && /^[ぁ-ゖァ-ヺ]+$/u.test(i.jp) && romaji.test(i.en),
  )
  const kanji = items.filter((i) => i.kind === 'kanji' && /^\p{Script=Han}$/u.test(i.jp))
  const phrases = items.filter(
    (i) => (i.kind === 'phrase' || i.kind === 'construction') && /[a-z]/i.test(i.en),
  )
  const previous = new Set(last.map((q) => identity(q.source)))
  const used = new Set<string>()
  const patterns = new Set<string>()
  const round: MemoryQuestion[] = []
  let katakana = Math.random() < 0.5
  for (const kind of order) {
    const pool = kind === 'kana' ? kana : kind === 'kanji' ? kanji : phrases
    const remaining = pool.filter((i) => !used.has(choiceKey(i.jp)))
    if (!remaining.length) continue
    const unseen = remaining.filter((i) => !previous.has(i.key ?? identity(i)))
    let candidates = unseen.length ? unseen : remaining
    const distinct = candidates.filter((i) => !i.pattern || !patterns.has(i.pattern))
    if (distinct.length) candidates = distinct
    if (kind === 'kana') {
      const script = candidates.filter((i) => /\p{Script=Katakana}/u.test(i.jp) === katakana)
      if (script.length) candidates = script
      katakana = !katakana
    }
    const source = pick(candidates, profile, checks[kind].skill, round.length % 3 === 2)
    let question = memoryQuestion(
      kind,
      source,
      pool,
      round.length % 2 === 0 || !profile.has(source.key ?? identity(source)),
    )
    if (used.has(choiceKey(question.item.jp))) question = memoryQuestion(kind, source, pool, false)
    if (question.options.length < 2) continue
    if (source.pattern) patterns.add(source.pattern)
    used.add(choiceKey(source.jp))
    used.add(choiceKey(question.item.jp))
    round.push(question)
  }
  return round
}
