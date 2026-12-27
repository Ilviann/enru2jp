import { z } from 'zod'
import {
  identity,
  kind,
  label,
  withinTarget,
  type Item,
  type LibraryItem,
  type Requirement,
  type UsageExample,
  type Exercise,
  type Level,
} from './pack'
export * from './pack'

export const skills = ['Reading', 'Listening', 'Speaking', 'Recall', 'Grammar'] as const
export type Skill = (typeof skills)[number]
export const modes = ['Normal', 'Silent', 'Headphones'] as const
export type Mode = (typeof modes)[number]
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
  // Keep unchanged references so repeated imports and syncs do not rewrite
  // the entire profile in IndexedDB.
  let out = a
  function update(key: string, value: Summary) {
    if (out === a) out = new Map(a)
    out.set(key, value)
  }
  for (const [key, incoming] of b) {
    const existing = out.get(key)
    if (!existing) {
      update(key, incoming)
      continue
    }
    let combined = existing.skills
    for (const skill of skills) {
      const x = existing.skills[skill],
        y = incoming.skills[skill]
      if (
        y &&
        (!x ||
          Date.parse(y.lastPracticed) > Date.parse(x.lastPracticed) ||
          (Date.parse(y.lastPracticed) === Date.parse(x.lastPracticed) && y.attempts > x.attempts))
      ) {
        if (combined === existing.skills) combined = { ...existing.skills }
        combined[skill] = y
      }
    }
    if (combined !== existing.skills) update(key, { ...existing, skills: combined })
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
export function familiar(profile: Profile, requirement: Requirement) {
  const key =
    'pattern' in requirement
      ? identity({ kind: 'syntax', jp: requirement.pattern, kana: '' })
      : identity(requirement)
  const entry = profile.get(key)
  if (!entry) return false
  return isFamiliar(entry)
}
export function isFamiliar(entry: Summary) {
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

export type Activity = {
  item: LibraryItem
  // A generated exercise still belongs to the source construction above.
  sentence?: Item
  skill: Skill
  teach?: boolean
  buildIn?: 'ja' | 'en'
  exercise?: Exercise
}
export function readyFor(profile: Profile, content: { requires?: Requirement[] }) {
  return !content.requires || content.requires.every((r) => familiar(profile, r))
}
export function exerciseSkill(exercise: Exercise): Skill {
  return exercise.type === 'cloze' ? 'Grammar' : exercise.type === 'listening' ? 'Listening' : 'Reading'
}
export function playable(exercise: Exercise, mode: Mode, voice: boolean) {
  return allowed(
    mode,
    voice || (exercise.type === 'listening' && !!exercise.recording),
    exerciseSkill(exercise),
  )
}
export function exerciseActivity(item: LibraryItem, exercise: Exercise): Activity {
  return { item, exercise, skill: exerciseSkill(exercise) }
}
export function afterLesson(
  item: LibraryItem,
  profile: Profile,
  mode: Mode,
  voice: boolean,
): Activity | undefined {
  const task = item.exercises?.find((e) => playable(e, mode, voice) && readyFor(profile, e))
  if (task) return exerciseActivity(item, task)
  if (item.parts) return { item, skill: 'Grammar' }
  if (canTest(item, 'Recall')) return { item, skill: 'Recall' }
}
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
export function due(stat: Stat, now: number, last = Date.parse(stat.lastPracticed)) {
  const interval =
    stat.score < 0.4
      ? 5 * 60000
      : stat.score < 0.7
        ? day / 4
        : day * Math.min(60, Math.pow(2, Math.max(0, stat.independent - 1)))
  return now - last >= interval
}

// The first reading introduces the card. Later practice can use any unlocked
// exercise for this skill. Each question earns one result, so give a group one
// position per question in the rotation. No exercise IDs are stored in progress.
function variant(
  item: LibraryItem,
  skill: Skill,
  attempts: number,
  profile: Profile,
  mode: Mode,
  voice: boolean,
) {
  const ordinary = canTest(item, skill) && allowed(mode, voice, skill)
  if (!item.exercises || (skill !== 'Listening' && skill !== 'Grammar' && skill !== 'Reading'))
    return ordinary
  const options = item.exercises.filter(
    (e) => exerciseSkill(e) === skill && playable(e, mode, voice) && readyFor(profile, e),
  )
  if (!options.length) return ordinary
  const size = options.reduce((n, e) => n + e.questions.length, Number(ordinary))
  let index = attempts % size
  if (ordinary && skill === 'Reading') index--
  if (index < 0) return true
  for (const e of options) {
    if (index < e.questions.length) return e
    index -= e.questions.length
  }
  return ordinary
}

// Keep one leading candidate per category. Rank each practiced skill once,
// even with several thousand due entries and an extensive portable profile.
export function choose(
  items: LibraryItem[],
  p: Profile,
  mode: Mode,
  voice: boolean,
  recent: string[],
  now = Date.now(),
  target: Level = 'N5',
): Activity {
  let turn = 0
  const loads = new Map(skills.map((s) => [s, 0]))
  for (const entry of p.values()) {
    if (entry.kind === 'domain' || entry.kind === 'theme' || entry.kind === 'syntax') continue
    for (const skill of skills) {
      const stat = entry.skills[skill]
      if (!stat) continue
      turn += stat.attempts
      loads.set(skill, loads.get(skill)! + stat.attempts)
    }
  }
  const ordering = skills
    .map((skill, i) => ({ skill, load: loads.get(skill)! * (i >= 3 ? 1.7 : 1) }))
    .filter(({ skill }) =>
      allowed(mode, voice || (skill === 'Listening' && items.some((i) => i.recordings)), skill),
    )
    .sort((a, b) => a.load - b.load)
  const packs = new Map<string, { next?: LibraryItem; lastReading: number; seen: number }>()
  type Candidate = { rank: number; activity?: Activity }
  const untested: Candidate = { rank: Infinity }
  const reviews: Candidate = { rank: Infinity }
  const fallback: Candidate = { rank: Infinity }
  const relearn: Candidate = { rank: Infinity }
  // Keep the five skill totals balanced without starving passage and usage
  // practice when isolated cards account for most of the reading attempts.
  const context: Candidate | undefined = turn % 12 === 5 ? { rank: Infinity } : undefined
  let first: LibraryItem | undefined
  for (const item of items) {
    if (!withinTarget(item, target) || !readyFor(p, item)) continue
    first ??= item
    const key = item.key ?? identity(item)
    const summary = p.get(key)
    const source = item.sourcePack ?? ''
    let pack = packs.get(source)
    if (!pack) {
      pack = { lastReading: 0, seen: 0 }
      packs.set(source, pack)
    }
    const held = recent.includes(key)
    if (!summary) {
      if (held) pack.lastReading = now
      else pack.next ??= item
      continue
    }
    const reading = summary.skills.Reading
    pack.seen++
    const last = reading ? Date.parse(reading.lastPracticed) : 0
    pack.lastReading = Math.max(pack.lastReading, last)
    if (reading && reading.score < 0.4 && !held) {
      const rank = reading.score + last / 1e14
      if ((reading.attempts === 1 || due(reading, now)) && rank < relearn.rank) {
        relearn.rank = rank
        relearn.activity = { item, skill: 'Reading', teach: true }
      }
      continue
    }
    for (let i = 0; i < ordering.length; i++) {
      const { skill } = ordering[i]
      const stat = summary.skills[skill]
      const option = variant(item, skill, stat?.attempts ?? 0, p, mode, voice)
      if (!option) continue
      const time = stat ? (skill === 'Reading' ? last : Date.parse(stat.lastPracticed)) : 0
      const rank = i * 0.3 + (stat?.score ?? 0.45) + time / 1e14
      // Only an eligible recent item may serve as a last resort in a tiny pool.
      const backupRank = rank + (held ? 10 : 0)
      const best = stat ? reviews : untested
      const eligible = !held && rank < best.rank && (!stat || due(stat, now, time))
      if (
        context &&
        option !== true &&
        !held &&
        rank < context.rank &&
        (!stat || due(stat, now, time))
      ) {
        context.rank = rank
        context.activity = exerciseActivity(item, option)
      }
      if (!eligible && backupRank >= fallback.rank) continue
      const activity = option === true ? { item, skill } : exerciseActivity(item, option)
      if (eligible) {
        best.rank = rank
        best.activity = activity
      }
      if (backupRank < fallback.rank) {
        fallback.rank = backupRank
        fallback.activity = activity
      }
    }
  }
  // Recover the rotation from reading proficiency, including after a transfer.
  const next = [...packs.values()]
    .filter((pack) => pack.next)
    .sort((a, b) => a.lastReading - b.lastReading || a.seen - b.seen)[0]?.next
  const fresh: Activity | undefined = next && { item: next, skill: 'Reading', teach: true }
  const review = relearn.activity ?? reviews.activity
  if (turn % 3 === 0 && fresh) return fresh
  if (relearn.activity && turn % 3 !== 2) return relearn.activity
  if (turn % 3 === 1 && review) return review
  if (context?.activity) return context.activity
  if (!first) throw Error('There are no eligible entries in this selection.')
  return (
    untested.activity ??
    review ??
    fresh ??
    fallback.activity ?? { item: first, skill: 'Reading', teach: true }
  )
}
