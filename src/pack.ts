import { z } from 'zod'
import { toHiragana } from 'wanakana'
import { generatorSchema } from './generation'

export const levels = ['N5', 'N4', 'N3', 'N2', 'N1'] as const
export type Level = (typeof levels)[number]
const level = z.enum(levels)
const text = z.string().trim().min(1).max(500)
export const label = text.max(96)
export const kind = z.enum(['kana', 'kanji', 'word', 'construction', 'phrase'])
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
export type Requirement = z.infer<typeof requirementSchema>
const requires = z.array(requirementSchema).min(1).max(12).optional()
const extraExample = exampleSchema.safeExtend({
  requires,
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
export function hasJapanese(text: string) {
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)
}
const commonQuestion = {
  prompt: text,
  answer: text,
  hint: text.optional(),
  explanation: text,
}
const question = z
  .strictObject({ ...commonQuestion, distractors: z.array(text).min(1).max(5) })
  .superRefine(({ answer, distractors }, ctx) => {
    const keys = [answer, ...distractors].map(choiceKey)
    if (keys.includes('') || new Set(keys).size !== keys.length)
      ctx.addIssue({ code: 'custom', path: ['distractors'], message: 'Provide distinct answers.' })
  })
const japaneseAnswer = text.refine(hasJapanese, 'Supply the Japanese answer or its reading.')
const dictation = z.strictObject({
  ...commonQuestion,
  input: z.literal('japanese'),
  answer: japaneseAnswer,
  alternatives: z.array(japaneseAnswer).max(20).optional(),
})
const task = {
  title: label,
  questions: z.array(question).min(1).max(12),
  requires,
}
const turn = z.strictObject({ speaker: label, text, translation: text.optional() })
const turns = z.array(turn).min(1).max(40)
const passage = z.string().trim().min(1).max(6000)
const id = label.regex(/^[a-z0-9][a-z0-9._-]*$/)
const table = z
  .strictObject({
    columns: z.array(label).min(2).max(8),
    rows: z.array(z.array(label).min(2).max(8)).min(1).max(80),
  })
  .refine(({ columns, rows }) => rows.every((r) => r.length === columns.length), {
    path: ['rows'],
    message: 'Give each row one cell per column.',
  })

// Each question practices the enclosing linguistic entry. Passage titles, text
// and question positions never become progress keys.
const exercise = z.discriminatedUnion('type', [
  z
    .strictObject({ ...task, type: z.literal('cloze'), text: passage.optional() })
    .refine((e) => e.questions.every((q) => q.prompt.split('___').length === 2), {
      path: ['questions'],
      message: 'Mark one blank with ___ in each prompt.',
    }),
  z.strictObject({ ...task, type: z.literal('usage'), text: passage.optional() }),
  z
    .strictObject({
      ...task,
      type: z.literal('reading'),
      text: passage.optional(),
      turns: turns.optional(),
      readings: z
        .array(label.regex(/^[ぁ-ゖァ-ヺー]+$/u))
        .max(3000)
        .optional(),
      translation: passage.optional(),
    })
    .superRefine((entry, ctx) => {
      if (!entry.text && !entry.turns)
        ctx.addIssue({
          code: 'custom',
          path: ['text'],
          message: 'Give a passage or a conversation to read.',
        })
      if (
        entry.readings &&
        (!entry.text || entry.readings.length !== (entry.text.match(/\p{Script=Han}+/gu)?.length ?? 0))
      )
        ctx.addIssue({
          code: 'custom',
          path: ['readings'],
          message: 'Give a reading for each group of kanji in the passage.',
        })
    }),
  z.strictObject({
    ...task,
    type: z.literal('listening'),
    turns,
    recording: id.optional(),
    questions: z
      .array(z.union([question, dictation]))
      .min(1)
      .max(12),
  }),
  z.strictObject({ ...task, type: z.literal('lookup'), table, text: passage.optional() }),
])
export type Exercise = z.infer<typeof exercise>
export type Question = Exercise['questions'][number]
export type Turn = z.infer<typeof turn>

const extendedItem = itemSchema
  .safeExtend({
    level: level.optional(),
    requires,
    exercises: z.array(exercise).min(1).max(16).optional(),
    generator: generatorSchema.optional(),
    optionCount: z.number().int().min(2).max(quizSize).optional(),
    choices: z
      .array(label)
      .min(1)
      .max(quizSize - 1)
      .optional(),
    dialogue: dialogueSchema
      .safeExtend({
        choices: z
          .array(label)
          .min(1)
          .max(quizSize - 1),
      })
      .optional(),
    alternativeParts: z.array(z.array(label).min(2).max(12)).min(1).max(12).optional(),
  })
  .superRefine((item, ctx) => {
    const count = item.optionCount ?? quizSize
    if (item.generator && (item.kind !== 'construction' || !item.pattern || !item.parts))
      ctx.addIssue({
        code: 'custom',
        path: ['generator'],
        message: 'Add a generator to a construction with a pattern and sentence parts.',
      })
    if ((item.choices?.length ?? 0) >= count)
      ctx.addIssue({ code: 'custom', path: ['choices'], message: 'Leave room for the correct answer.' })
    if (item.dialogue && item.dialogue.choices.length !== count - 1)
      ctx.addIssue({
        code: 'custom',
        path: ['dialogue', 'choices'],
        message: 'Supply exactly ' + (count - 1) + ' incorrect replies.',
      })
    if (item.requires?.some((r) => 'jp' in r && identity(r) === identity(item)))
      ctx.addIssue({ code: 'custom', path: ['requires'], message: 'An entry cannot require itself.' })
    if (item.alternativeParts) {
      const sorted = (parts: string[]) => JSON.stringify([...parts].sort())
      const original = item.parts && sorted(item.parts)
      if (item.alternativeParts.some((parts) => sorted(parts) !== original))
        ctx.addIssue({
          code: 'custom',
          path: ['alternativeParts'],
          message: 'Use the same Japanese tiles in every accepted order.',
        })
    }
  })
export type Item = z.infer<typeof extendedItem>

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
export type LibraryItem = Item & {
  sourcePack?: string
  recordings?: Record<string, string>
  key?: string
}
export const identity = (item: { kind: string; jp: string; kana: string }) =>
  JSON.stringify([item.kind, item.jp.normalize(), item.kana.normalize()])

// Recordings are self-contained. Imported content cannot initiate requests for
// remote media. Check the encoding and file signature before handing it to audio.
const recording = z
  .string()
  .max(20 * 1024 * 1024)
  .refine((value) => {
    const match = /^data:audio\/(mpeg|wav);base64,/.exec(value)
    if (!match) return false
    const data = value.slice(match[0].length)
    if (!data || data.length % 4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(data)) return false
    const start = atob(data.slice(0, 16))
    return match[1] === 'wav'
      ? start.startsWith('RIFF') && start.slice(8, 12) === 'WAVE'
      : start.startsWith('ID3') || (start.charCodeAt(0) === 255 && (start.charCodeAt(1) & 224) === 224)
  }, 'Use an embedded base64 MP3 or WAV recording.')
const header = { id, title: label, version: z.number().int().positive() }
export const packSchema = z
  .discriminatedUnion('format', [
    z.strictObject({
      format: z.literal('japanese-pack/1'),
      ...header,
      items: z.array(itemSchema).min(1).max(10000),
    }),
    z.strictObject({
      format: z.literal('japanese-pack/2'),
      ...header,
      level: level.optional(),
      items: z.array(extendedItem).min(1).max(10000),
      recordings: z.record(id, recording).optional(),
    }),
  ])
  .superRefine((pack, ctx) => {
    if (new Set(pack.items.map(identity)).size !== pack.items.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate items in the same pack.' })
    if (pack.format === 'japanese-pack/2') {
      pack.items.forEach((item, i) =>
        item.exercises?.forEach((e, j) => {
          if (
            e.type === 'listening' &&
            e.recording &&
            !Object.hasOwn(pack.recordings ?? {}, e.recording)
          )
            ctx.addIssue({
              code: 'custom',
              path: ['items', i, 'exercises', j, 'recording'],
              message: 'No matching recording in this pack.',
            })
        }),
      )
    }
  })
export type Pack = z.infer<typeof packSchema>
export function packLevel(pack: Pack) {
  return pack.format === 'japanese-pack/2' ? pack.level : undefined
}
export function withinTarget(item: Item, target: Level) {
  return !item.level || levels.indexOf(item.level) <= levels.indexOf(target)
}

export function accepts(item: Item, answer: string) {
  return matchesJapanese(answer, [item.jp, item.kana, ...(item.alternatives ?? [])])
}
export function matchesJapanese(answer: string, forms: string[]) {
  const normalize = (s: string) =>
    toHiragana(
      s
        .normalize('NFKC')
        .trim()
        .replace(/[\s。？！.?!、]/gu, ''),
      { passRomaji: true },
    )
  const typed = normalize(answer)
  return !!typed && forms.some((s) => normalize(s) === typed)
}
