import { toHiragana } from 'wanakana'
import { distinctMeaning, shuffled } from './content'
import { isNewWording, learnedVariations } from './memoryPhrases'
import {
  choiceKey,
  due,
  identity,
  quizSize,
  type Item,
  type LibraryItem,
  type Profile,
  type Skill,
  type Stat,
  type Summary,
} from './model'

export const checks = {
  read: { name: 'Japanese to English', prompt: 'Choose the English translation', skill: 'Reading' },
  kanji: { name: 'Kanji meaning', prompt: 'What does this kanji mean?', skill: 'Reading' },
  kana: { name: 'Kana to romaji', prompt: 'Choose the romaji', skill: 'Reading' },
  translate: { name: 'English to Japanese', prompt: 'Choose the Japanese translation', skill: 'Recall' },
  transcribe: { name: 'Audio to Japanese', prompt: 'What did you hear?', skill: 'Listening' },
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

// Group alternate romanizations (shi/si, chi/ti) and equivalent sounds.
const kanaKey = (text: string) =>
  toHiragana(text.toLowerCase()).replaceAll('ぢ', 'じ').replaceAll('づ', 'ず').replaceAll('を', 'お')

// Reserve both sides of every pair. Menu availability and the live question
// use the same test, including ambiguous readings and alternate translations.
function acceptChoice(item: Item) {
  const meaning = item.kind === 'kana' ? kanaKey : item.kind === 'kanji' ? choiceKey : english
  const valid = item.kind === 'kanji' || item.kind === 'word' ? distinctMeaning(item) : undefined
  const meanings = new Set([meaning(item.en)])
  const spellings = new Set(forms(item))
  return (candidate: Item) => {
    // A lone word among sentences (or vice versa) would give away the answer.
    if ((item.kind === 'word') !== (candidate.kind === 'word')) return false
    const key = meaning(candidate.en)
    if (!key || meanings.has(key) || (valid && !valid(candidate))) return false
    const keys = forms(candidate)
    if (keys.some((k) => spellings.has(k))) return false
    meanings.add(key)
    keys.forEach((s) => spellings.add(s))
    return true
  }
}

type Pool = { entries: LibraryItem[]; variations?: (source: LibraryItem) => Item[] }
const entryKey = (item: LibraryItem) => item.key ?? identity(item)

function memoryQuestion(kind: Check, source: LibraryItem, pool: Pool, vary: boolean): MemoryQuestion {
  const variants = shuffled(pool.variations?.(source) ?? [])
  const item = vary ? (variants.find(isNewWording(source)) ?? source) : source
  const japanese = inJapanese(kind)
  const size = item.optionCount ?? quizSize
  const choices = [item]
  const accept = acceptChoice(item)
  function fill(candidates: Item[]) {
    for (const candidate of candidates) {
      if (choices.length === size) break
      if (accept(candidate)) choices.push(candidate)
    }
  }
  // Prefer parallel variations. The only other options are learned entries,
  // never free-form pack distractors or a fallback from the full starter.
  fill(variants)
  if (choices.length < size) {
    const peers = shuffled(pool.entries)
    fill(peers.filter((i) => i.kind === item.kind && i.theme === item.theme))
    fill(peers)
  }
  const options = shuffled(choices).map((i) => (japanese ? { text: i.jp, item: i } : { text: i.en }))
  return { kind, source, item, answer: japanese ? item.jp : item.en, options }
}

function pick(items: LibraryItem[], profile: Profile, skill: Skill) {
  const now = Date.now()
  const priority = items.filter((item) => {
    const stat = profile.get(entryKey(item))?.skills[skill]
    return !stat || due(stat, now) || stat.score < 0.4
  })
  const pool = priority.length ? priority : items
  return pool[Math.floor(Math.random() * pool.length)]
}

// One unaided success is enough to start reviewing a card. A miss can drop
// the estimate below half. Prerequisites and new combinations still need 80%.
function reviewable(entry: Summary) {
  const ready = (s?: Stat) => !!s && s.independent > 0 && s.score >= 0.5
  return ready(entry.skills.Reading) || (entry.kind === 'construction' && ready(entry.skills.Grammar))
}

function playable(pool: Pool) {
  return pool.entries.some((source) => {
    const accept = acceptChoice(source)
    return pool.entries.some(accept) || pool.variations?.(source).some(accept)
  })
}

// Use the same resolved, target- and prerequisite-eligible entries as daily
// practice. Shared patterns, themes and domains never unlock a card.
export function prepareMemory(items: LibraryItem[], profile: Profile, catalog = items) {
  const learned: LibraryItem[] = []
  const kana: Pool = { entries: [] }
  const kanji: Pool = { entries: [] }
  const words: Pool = { entries: [] }
  const variations = learnedVariations(items, profile, catalog, 'memory')
  const phrases: Pool = { entries: [], variations }
  for (const item of items) {
    const entry = profile.get(entryKey(item))
    if (!entry || !reviewable(entry)) continue
    learned.push(item)
    if (item.kind === 'kana' && /^[ぁ-ゖァ-ヺ]+$/u.test(item.jp) && romaji.test(item.en))
      kana.entries.push(item)
    if (item.kind === 'kanji' && /^\p{Script=Han}$/u.test(item.jp)) kanji.entries.push(item)
    if (!/[a-z]/i.test(item.en)) continue
    if (item.kind === 'word') words.entries.push(item)
    if (item.kind === 'phrase' || item.kind === 'construction') phrases.entries.push(item)
  }
  const ready = new Set([kana, kanji, words, phrases].filter(playable))
  // Only mix groups which can supply their own answer choices.
  const groups = [words, phrases].filter((pool) => ready.has(pool))
  const both = { entries: groups.flatMap((pool) => pool.entries), variations }
  if (groups.length) ready.add(both)
  function withTranslations(text: Pool) {
    const pools = { kana, kanji, read: text, translate: text, listen: text, transcribe: text }
    const available = kinds.filter((k) => ready.has(pools[k]))
    return { pools, profile, available, learned }
  }
  return {
    ...withTranslations(both),
    words: withTranslations(words),
    phrases: withTranslations(phrases),
  }
}

export type MemoryDeck = ReturnType<typeof prepareMemory>
type ReviewSet = Pick<MemoryDeck, 'pools' | 'profile' | 'available'>

export function memoryRound(
  selection: Selection,
  { pools, profile, available }: ReviewSet,
  voice: boolean,
  last: MemoryQuestion[] = [],
) {
  const enabled = available.filter((k) => voice || !spoken(k))
  if (selection !== 'mixed' && !enabled.includes(selection)) return []
  const order = selection === 'mixed' ? shuffled(enabled) : Array<Check>(6).fill(selection)
  const previous = new Set(last.map((q) => entryKey(q.source)))
  const used = new Set<string>()
  const patterns = new Set<string>()
  const round: MemoryQuestion[] = []
  let katakana = Math.random() < 0.5
  let preferWord = Math.random() < 0.5
  let varyPhrase = true
  for (const kind of order) {
    const pool = pools[kind]
    const translation = kind !== 'kana' && kind !== 'kanji'
    let remaining = pool.entries.filter((i) => !used.has(choiceKey(i.jp)))
    while (remaining.length) {
      const unseen = remaining.filter((i) => !previous.has(entryKey(i)))
      let candidates = unseen.length ? unseen : remaining
      if (translation) {
        const preferred = candidates.filter((i) => (i.kind === 'word') === preferWord)
        if (preferred.length) candidates = preferred
      }
      const distinct = candidates.filter((i) => !i.pattern || !patterns.has(i.pattern))
      if (distinct.length) candidates = distinct
      if (kind === 'kana') {
        const script = candidates.filter((i) => /\p{Script=Katakana}/u.test(i.jp) === katakana)
        if (script.length) candidates = script
      }
      const source = pick(candidates, profile, checks[kind].skill)
      let question = memoryQuestion(kind, source, pool, varyPhrase)
      if (
        question.item !== source &&
        (used.has(choiceKey(question.item.jp)) || question.options.length < 2)
      )
        question = memoryQuestion(kind, source, pool, false)
      if (question.options.length < 2) {
        remaining = remaining.filter((i) => i !== source)
        continue
      }
      if (kind === 'kana') katakana = !katakana
      if (translation) {
        preferWord = source.kind !== 'word'
        if (source.kind !== 'word') varyPhrase = !varyPhrase
      }
      if (source.pattern) patterns.add(source.pattern)
      used.add(choiceKey(source.jp))
      used.add(choiceKey(question.item.jp))
      round.push(question)
      break
    }
  }
  return round
}
