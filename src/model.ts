import { z } from 'zod'
import { toHiragana } from 'wanakana'

export const skills = ['Reading', 'Listening', 'Speaking', 'Recall', 'Grammar'] as const
export type Skill = (typeof skills)[number]
export const modes = ['Normal', 'Silent', 'Headphones'] as const
export type Mode = (typeof modes)[number]
const text = z.string().trim().min(1).max(500)
const label = text.max(96)
const kind = z.enum(['kana', 'kanji', 'word', 'construction', 'phrase'])
const entryKey = { kind, jp: label, kana: label.regex(/^[ぁ-ゖァ-ヺー・\s、。？！]+$/u) }
const exampleSchema = z
  .strictObject({
    example: text,
    translation: text,
    readings: z.array(label).max(100).optional(),
  })
  .refine(
    ({ example, readings }) =>
      !readings || readings.length === (example.match(/\p{Script=Han}+/gu)?.length ?? 0),
    'Give a reading for each group of kanji in the example.',
  )
const requirementSchema = z.union([z.strictObject(entryKey), z.strictObject({ pattern: label })])
const extraExample = exampleSchema.safeExtend({
  requires: z.array(requirementSchema).min(1).max(12).optional(),
})
export type UsageExample = z.infer<typeof extraExample>
export const quizSize = 6
export function choiceKey(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’]/gu, "'")
    .replace(/[\s。、,.?!]+/gu, '')
}
const dialogueSchema = exampleSchema.safeExtend({
  situation: text,
  continuation: z.boolean().optional(),
  choices: z.array(label).length(quizSize - 1),
})
const itemSchema = exampleSchema
  .safeExtend({
    ...entryKey,
    jpReadings: z
      .array(label.regex(/^[ぁ-ゖァ-ヺー]+$/u))
      .min(1)
      .max(48)
      .optional(),
    en: label,
    domain: label,
    theme: label,
    note: text,
    examples: z.array(extraExample).max(20).optional(),
    pattern: label.optional(),
    parts: z.array(label).min(2).max(12).optional(),
    alternatives: z.array(label).max(20).optional(),
    choices: z
      .array(label)
      .min(2)
      .max(quizSize - 1)
      .optional(),
    dialogue: dialogueSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (item.jpReadings) {
      let n = 0
      const kana = item.jp.replace(/\p{Script=Han}+/gu, () => item.jpReadings![n++] ?? '')
      if (n !== item.jpReadings.length || kana !== item.kana)
        ctx.addIssue({
          code: 'custom',
          path: ['jpReadings'],
          message: 'The readings must match the Japanese text and its kana.',
        })
    }
    if (item.examples) {
      const sentences = [item, ...item.examples].map((e) => e.example.normalize())
      if (new Set(sentences).size !== sentences.length)
        ctx.addIssue({ code: 'custom', message: 'Examples must be distinct.' })
    }
    if (item.parts && item.parts.join('') !== item.jp)
      ctx.addIssue({ code: 'custom', message: 'Sentence parts must form the Japanese text.' })
    // Older packs allowed capitalization and punctuation variants. Deduplicate
    // those when filling the quiz, keeping existing packs importable.
    if (item.choices && new Set([...item.choices, item.en]).size !== item.choices.length + 1)
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'Answer choices must be distinct.' })
    if (item.dialogue) {
      const { choices } = item.dialogue
      const keys = [item.jp, ...choices].map(choiceKey)
      if (
        keys.includes('') ||
        new Set(keys).size !== keys.length ||
        choices.some((c) => accepts(item, c))
      )
        ctx.addIssue({
          code: 'custom',
          path: ['dialogue', 'choices'],
          message: 'Replies must be distinct and exclude accepted answers.',
        })
    }
  })
export type Item = z.infer<typeof itemSchema>

// Kana between kanji groups can also occur inside a reading (映画が好き).
// Use the author's boundaries for these prompts. Older packs can show one
// reading above the whole phrase without guessing a split.
export function readingParts({ jp, kana, jpReadings }: Pick<Item, 'jp' | 'kana' | 'jpReadings'>) {
  const chunks = jp.split(/(\p{Script=Han}+)/gu)
  let readings = jpReadings
  if (!readings && chunks.length === 3 && kana.startsWith(chunks[0]) && kana.endsWith(chunks[2])) {
    const reading = kana.slice(chunks[0].length, kana.length - chunks[2].length)
    if (reading) readings = [reading]
  }
  if (!readings) return [{ text: jp, reading: kana }]
  return chunks.map((text, i) => ({ text, reading: i % 2 ? readings[(i - 1) / 2] : undefined }))
}
// Only the assembled library needs provenance. Progress and pack files stay portable.
export type LibraryItem = Item & { sourcePack?: string }
export const identity = (item: Pick<Summary, 'kind' | 'jp' | 'kana'>) =>
  JSON.stringify([item.kind, item.jp.normalize(), item.kana.normalize()])

export const packSchema = z
  .strictObject({
    format: z.literal('japanese-pack/1'),
    id: label.regex(/^[a-z0-9][a-z0-9._-]*$/),
    title: label,
    version: z.number().int().positive(),
    items: z.array(itemSchema).min(1).max(10000),
  })
  .refine(
    (pack) => new Set(pack.items.map(identity)).size === pack.items.length,
    'Duplicate items in the same pack.',
  )
export type Pack = z.infer<typeof packSchema>

const date = z.iso.datetime()
const count = z.number().int().nonnegative().max(1_000_000_000)
const statSchema = z
  .strictObject({
    attempts: count.positive(),
    independent: count,
    assisted: count,
    score: z.number().min(0).max(1),
    lastPracticed: date,
  })
  .refine((s) => s.independent + s.assisted <= s.attempts, 'Invalid practice counts.')
export type Stat = z.infer<typeof statSchema>
const summary = z
  .strictObject({
    kind: z.enum([...kind.options, 'domain', 'theme', 'syntax']),
    jp: label,
    kana: label.or(z.literal('')),
    en: label,
    skills: z.partialRecord(z.enum(skills), statSchema),
  })
  .refine((s) => Object.keys(s.skills).length > 0, 'Empty proficiency record.')
export type Summary = z.infer<typeof summary>
export type Profile = Map<string, Summary>
const progressSchema = z.strictObject({
  format: z.literal('japanese-progress/1'),
  exportedAt: date,
  elements: z.array(summary).max(100000),
})
export const keyFor = identity
export function exportData(profile: Profile) {
  return {
    format: 'japanese-progress/1',
    exportedAt: new Date().toISOString(),
    elements: [...profile.values()],
  }
}
export function parseData(raw: unknown) {
  const { elements } = progressSchema.parse(raw)
  const map: Profile = new Map(elements.map((s) => [keyFor(s), s]))
  if (map.size !== elements.length) throw Error('Duplicate progress entries.')
  return map
}

// Pick a whole summary per skill. Summing overlapping exports would duplicate practice.
export function merge(a: Profile, b: Profile): Profile {
  const out = new Map(a)
  for (const [key, incoming] of b) {
    const existing = out.get(key)
    if (!existing) {
      out.set(key, incoming)
      continue
    }
    const combined = { ...existing.skills }
    for (const skill of skills) {
      const x = existing.skills[skill],
        y = incoming.skills[skill]
      if (
        y &&
        (!x ||
          Date.parse(y.lastPracticed) > Date.parse(x.lastPracticed) ||
          (Date.parse(y.lastPracticed) === Date.parse(x.lastPracticed) && y.attempts > x.attempts))
      )
        combined[skill] = y
    }
    out.set(key, { ...existing, skills: combined })
  }
  return out
}

export type Result = 'independent' | 'assisted' | 'missed'
export function record(
  profile: Profile,
  item: Item,
  skill: Skill,
  result: Result,
  now = new Date(),
): Profile {
  const next = new Map(profile)
  const tags = (['theme', 'domain'] as const).map((kind) => ({
    kind,
    jp: item[kind],
    kana: '',
    en: item[kind],
  }))
  const syntax = item.pattern
    ? [{ kind: 'syntax' as const, jp: item.pattern, kana: '', en: item.pattern }]
    : []
  for (const { kind, jp, kana, en } of [item, ...tags, ...syntax]) {
    const element = { kind, jp, kana, en, skills: {} }
    const key = keyFor(element)
    const previous = profile.get(key)?.skills
    const old = previous?.[skill]
    const value = { independent: 1, assisted: 0.5, missed: 0 }[result]
    const stat: Stat = {
      attempts: (old?.attempts ?? 0) + 1,
      independent: (old?.independent ?? 0) + Number(result === 'independent'),
      assisted: (old?.assisted ?? 0) + Number(result === 'assisted'),
      score: Number(((old?.score ?? 0.35) * 0.54 + value * 0.46).toFixed(4)),
      lastPracticed: now.toISOString(),
    }
    next.set(key, { kind, jp, kana, en, skills: { ...previous, [skill]: stat } })
  }
  return next
}

export const personal = (p: Profile) =>
  [...p.values()].filter((s) => s.kind !== 'domain' && s.kind !== 'theme' && s.kind !== 'syntax')
const confidentScore = 0.8
function familiar(profile: Profile, requirement: z.infer<typeof requirementSchema>) {
  const key =
    'pattern' in requirement
      ? identity({ kind: 'syntax', jp: requirement.pattern, kana: '' })
      : identity(requirement)
  const entry = profile.get(key)
  if (!entry) return false
  const { Reading, Grammar } = entry.skills
  if (Reading && Reading.score >= confidentScore) return true
  return (
    (entry.kind === 'syntax' || entry.kind === 'construction') && (Grammar?.score ?? 0) >= confidentScore
  )
}
export function examplePools(item: Item, profile: Profile) {
  const regular: UsageExample[] = []
  const advanced: UsageExample[] = []
  for (const example of item.examples ?? []) {
    if (!example.requires) regular.push(example)
    else if (example.requires.every((r) => familiar(profile, r))) advanced.push(example)
  }
  return { regular, advanced }
}
export function totals(summaries: Summary[], skill: Skill) {
  const known = summaries.flatMap((s) => (s.skills[skill] ? [s.skills[skill]!] : []))
  return {
    count: known.length,
    confident: known.filter((s) => s.score >= confidentScore).length,
    attempts: known.reduce((sum, s) => sum + s.attempts, 0),
    independent: known.reduce((sum, s) => sum + s.independent, 0),
  }
}
export function report(profile: Profile) {
  const items = personal(profile)
  const lines = ['Japanese study progress', '']
  for (const skill of skills) {
    const t = totals(items, skill)
    if (t.count)
      lines.push(
        skill +
          ' — ' +
          t.count +
          ' items practiced, ' +
          t.independent +
          ' of ' +
          t.attempts +
          ' attempts completed independently.',
      )
  }
  for (const category of ['domain', 'theme', 'syntax', 'items']) {
    const rows = category === 'items' ? items : [...profile.values()].filter((s) => s.kind === category)
    if (!rows.length) continue
    lines.push(
      '',
      {
        items: 'Language skills by item',
        domain: 'Domains',
        theme: 'Themes',
        syntax: 'Sentence patterns',
      }[category]!,
    )
    for (const row of rows) {
      const name = category === 'items' ? row.jp + ' (' + row.en + ')' : row.en
      const facts = skills.flatMap((k) => {
        const s = row.skills[k]
        if (!s) return []
        return [
          k +
            ' — ' +
            s.independent +
            ' independent, ' +
            s.assisted +
            ' assisted, ' +
            (s.attempts - s.independent - s.assisted) +
            ' missed',
        ]
      })
      lines.push(name + ' · ' + facts.join(' / '))
    }
  }
  return lines.join('\n')
}

export function accepts(item: Item, answer: string) {
  const normalize = (s: string) =>
    toHiragana(
      s
        .normalize('NFKC')
        .trim()
        .replace(/[\s。？！.?!、]/gu, ''),
      { passRomaji: true },
    )
  return [item.jp, item.kana, ...(item.alternatives ?? [])].some(
    (s) => normalize(s) === normalize(answer),
  )
}

export type Activity = { item: LibraryItem; skill: Skill; teach?: boolean; buildIn?: 'ja' | 'en' }
export function allowed(mode: Mode, voice: boolean, skill: Skill) {
  if (skill === 'Speaking') return mode === 'Normal'
  if (skill === 'Listening') return mode !== 'Silent' && voice
  return true
}
export function canTest(i: Item, s: Skill) {
  if (s === 'Grammar') return !!i.parts
  if (s === 'Recall') return i.kind !== 'kana' && i.kind !== 'construction'
  return s === 'Reading' || i.kind !== 'kana'
}
const day = 86400000
export function due(stat: Stat, now: number) {
  const interval =
    stat.score < 0.4
      ? 5 * 60000
      : stat.score < 0.7
        ? day / 4
        : day * Math.min(60, Math.pow(2, Math.max(0, stat.independent - 1)))
  return now - Date.parse(stat.lastPracticed) >= interval
}

// Rank new material, weak skills and spaced reviews separately. Recently shown
// concepts are held back briefly, even when their other skills remain untested.
export function choose(
  items: LibraryItem[],
  p: Profile,
  mode: Mode,
  voice: boolean,
  recent: string[],
  now = Date.now(),
): Activity {
  const records = personal(p)
  const usage = skills.map((skill) => totals(records, skill).attempts)
  const turn = usage.reduce((a, b) => a + b, 0)
  const packs = new Map<string, { next?: LibraryItem; lastReading: number; seen: number }>()
  const untested: Activity[] = []
  const reviews: Activity[] = []
  const fallback: Activity[] = []
  const relearn: Activity[] = []
  const loads = usage.map((n, i) => n * (i >= 3 ? 1.7 : 1))
  const ordering = skills
    .map((skill, i) => ({ skill, load: loads[i], i }))
    .filter((s) => allowed(mode, voice, s.skill))
    .sort((a, b) => a.load - b.load || a.i - b.i)
  const candidateSkills = ordering.map((s) => s.skill)
  for (const item of items) {
    const key = identity(item)
    const summary = p.get(key)
    const source = item.sourcePack ?? ''
    let pack = packs.get(source)
    if (!pack) {
      pack = { lastReading: 0, seen: 0 }
      packs.set(source, pack)
    }
    if (!summary) {
      // Respect each author's sequence. Skipping a new item gives other packs a
      // chance without recording any practice or changing proficiency.
      if (recent.includes(key)) pack.lastReading = now
      else pack.next ??= item
      continue
    }
    const reading = summary.skills.Reading
    pack.seen++
    if (reading) pack.lastReading = Math.max(pack.lastReading, Date.parse(reading.lastPracticed))
    if (reading && reading.score < 0.4 && !recent.includes(key)) {
      if (reading.attempts === 1 || due(reading, now))
        relearn.push({ item, skill: 'Reading', teach: true })
      continue
    }
    for (const skill of candidateSkills) {
      if (!canTest(item, skill)) continue
      const stat = summary.skills[skill]
      const a = { item, skill }
      fallback.push(a)
      if (recent.includes(key)) continue
      if (!stat) untested.push(a)
      else if (due(stat, now)) reviews.push(a)
    }
  }
  const prioritize = (a: Activity, b: Activity) => {
    const rank = (v: Activity) => {
      const s = p.get(identity(v.item))?.skills[v.skill]
      return (
        candidateSkills.indexOf(v.skill) * 0.3 +
        (s?.score ?? 0.45) +
        (s ? Date.parse(s.lastPracticed) / 1e14 : 0)
      )
    }
    return rank(a) - rank(b)
  }
  const best = (list: Activity[]) =>
    list.reduce<Activity | undefined>((acc, a) => (!acc || prioritize(a, acc) < 0 ? a : acc), undefined)
  // Reconstruct rotation from reading progress across sessions, even after an
  // import. A long pack cannot block an unstarted one. Reviews compete globally.
  const next = [...packs.values()]
    .filter((pack) => pack.next)
    .sort((a, b) => a.lastReading - b.lastReading || a.seen - b.seen)[0]?.next
  const fresh: Activity | undefined = next && { item: next, skill: 'Reading', teach: true }
  const review = best(relearn) ?? best(reviews)
  const extend = best(untested)
  if (turn % 3 === 0 && fresh) return fresh
  if (relearn.length && turn % 3 !== 2) return review!
  if (turn % 3 === 1 && review) return review
  return (
    extend ??
    review ??
    fresh ??
    best(fallback.filter((a) => !recent.includes(identity(a.item)))) ??
    best(fallback) ?? { item: items[0], skill: 'Reading', teach: true }
  )
}
