import test from 'node:test'
import assert from 'node:assert/strict'
import { assembly, matchesAssembly } from '../src/assembly'
import { starter, library, answers, catalog, resolveEntries, preparePractice } from '../src/content'
import { exercises } from '../src/n5/exercises'
import {
  choose,
  afterLesson,
  matchesJapanese,
  exerciseSkill,
  exportData,
  identity,
  packSchema,
  parseData,
  playable,
  readyFor,
  record,
  type Item,
  type Exercise,
  type LibraryItem,
  type Profile,
} from '../src/model'

const station: Item = starter.items.find((i) => i.kind === 'word' && i.jp === '駅')!
const key = { kind: station.kind, jp: station.jp, kana: station.kana }
const by = (jp: string): Item => starter.items.find((i) => i.kind === 'word' && i.jp === jp)!
const base = { id: 'test', title: 'Test', version: 1, items: [station] }
const original = { ...base, format: 'japanese-pack/1' }
const modern = { ...base, format: 'japanese-pack/2' }
const parse = (item: unknown) => packSchema.parse({ ...modern, items: [item] })
const question = {
  prompt: '駅___行きます。',
  answer: 'に',
  distractors: ['と', 'が', 'を'],
  explanation: 'に marks the destination.',
}
const cloze: Exercise = { type: 'cloze', title: 'Destination', questions: [question] }
const listening: Exercise = {
  type: 'listening',
  title: 'Window',
  turns: [{ speaker: 'A', text: 'えき' }],
  questions: [question],
}
const known = (item: Item) =>
  record(record(new Map(), item, 'Reading', 'independent'), item, 'Reading', 'independent')

test('v1 stays strict and v2 levels, shorter quizzes, and valid alternative word orders round-trip', () => {
  assert.deepEqual(packSchema.parse(original), original)
  for (const field of [{ level: 'N5' }, { requires: [key] }, { optionCount: 4 }, { exercises: [cloze] }])
    assert.equal(
      packSchema.safeParse({ ...original, items: [{ ...by('電車'), ...field }] }).success,
      false,
    )
  assert.throws(() => packSchema.parse({ ...original, level: 'N5' }))
  assert.throws(() => packSchema.parse({ ...modern, level: 'N6' }))
  assert.throws(() => parse({ ...station, requires: [key] }))
  assert.throws(() => parse({ ...station, requires: [{ pattern: 'A', id: 'foreign' }] }))
  const item: Item = {
    ...by('電車'),
    level: 'N3',
    requires: [key],
    optionCount: 3,
    choices: ['Ferry'],
    exercises: [cloze],
  }
  const v2 = packSchema.parse({ ...modern, level: 'N4', items: [item] })
  const file = JSON.parse(JSON.stringify(v2))
  assert.deepEqual(packSchema.parse(file), file)
  assert.equal(answers(item, library([])).length, 3)
  assert.throws(() => parse({ ...item, optionCount: 1 }))
  assert.throws(() => parse({ ...item, optionCount: 2, choices: ['Boat', 'Bus'] }))
  const dialogue: Item = starter.items.find((i) => i.dialogue)!
  const short = {
    ...dialogue,
    optionCount: 3,
    dialogue: { ...dialogue.dialogue!, choices: dialogue.dialogue!.choices.slice(0, 2) },
  }
  assert.deepEqual(parse(short).items[0], short)
  assert.throws(() => parse({ ...short, optionCount: 4 }))
  const sentence: Item = {
    ...station,
    kind: 'construction',
    jp: '朝駅で会います',
    kana: 'あさえきであいます',
    parts: ['朝', '駅で', '会います'],
    alternativeParts: [['駅で', '朝', '会います']],
  }
  assert.deepEqual(parse(sentence).items[0], sentence)
  const build = assembly(sentence, [], 'ja')
  assert.ok(matchesAssembly(sentence, build, sentence.alternativeParts![0]))
  assert.ok(!matchesAssembly(sentence, build, ['会います', '朝', '駅で']))
  assert.ok(
    !matchesAssembly(
      sentence,
      assembly({ ...sentence, en: 'Meet me' }, [], 'en'),
      sentence.alternativeParts![0],
    ),
  )
  for (const parts of [[['駅で', '駅で', '会います']], [['朝', '会います']], []])
    assert.throws(() => parse({ ...sentence, alternativeParts: parts }))
})

test('v2 validates every question, annotated passage, conversation, table and offline recording', () => {
  const text = 'あ'.repeat(650)
  const passage = { ...cloze, type: 'reading', text }
  assert.doesNotThrow(() => parse({ ...station, exercises: [passage] }))
  for (const bad of [
    { ...cloze, type: 'future' },
    { ...cloze, questions: [] },
    { ...cloze, requires: [] },
    { ...passage, text: '' },
    { ...passage, text: undefined },
    { ...passage, readings: ['あ'] },
    { ...passage, text: 'あ'.repeat(6001) },
    { ...listening, turns: [] },
    { ...listening, recording: 'missing' },
    { ...listening, recording: 'https://example.org/a.wav' },
    { ...cloze, type: 'lookup', table: { columns: ['Day', 'Time'], rows: [['Today', '12', '13']] } },
    ...[
      { prompt: '駅に行きます。' },
      { answer: ' ' },
      { distractors: ['に。'] },
      { distractors: ['を', 'を！'] },
      { distractors: [] },
      { distractors: Array(6).fill('と') },
      { explanation: '' },
      { lesson: 'x' },
    ].map((value) => ({ ...cloze, questions: [{ ...question, ...value }] })),
  ])
    assert.throws(() => parse({ ...station, exercises: [bad] }))
  const recorded = {
    ...modern,
    items: [{ ...station, exercises: [{ ...listening, recording: 'intro' }] }],
  }
  for (const intro of [
    'https://example.org/x',
    'data:text/html;base64,SGVsbG8=',
    'data:audio/wav;base64,SGVsbG8=',
    'data:audio/mpeg;base64,@@@!',
  ])
    assert.throws(() => packSchema.parse({ ...recorded, recordings: { intro } }))
})

test('N5 exercises are reachable, self-contained and use the enclosing skill without lesson references', () => {
  const cards = library([]).filter((i) => i.exercises)
  assert.deepEqual(cards.map((i) => i.jp).sort(), Object.keys(exercises).sort())
  assert.equal(cards.length, 12)
  const types = new Set()
  let profile: Profile = new Map()
  for (const card of cards) {
    assert.equal(card.level, 'N5')
    for (const exercise of card.exercises!) {
      types.add(exercise.type)
      assert.ok(readyFor(profile, exercise))
      for (const q of exercise.questions) {
        assert.ok(q.answer && q.explanation)
        profile = record(profile, card, exerciseSkill(exercise), 'independent')
      }
    }
  }
  assert.deepEqual([...types].sort(), ['cloze', 'listening', 'lookup', 'reading', 'usage'])
  const data = JSON.stringify(exportData(profile))
  assert.doesNotMatch(
    data,
    /exercises|level|N5|questions|recordings|speaker|turns|sourcePack|foundation|title|passage/,
  )
  assert.deepEqual(parseData(JSON.parse(data)), profile)
  assert.equal(profile.get(identity(by('切符')))?.skills.Listening?.independent, 2)
  assert.equal(profile.get(identity(by('バス')))?.skills.Reading?.independent, 2)
})

test('typed listening accepts authored Japanese forms and rejects mixed question formats', () => {
  const typed = {
    prompt: 'Where?',
    input: 'japanese',
    answer: '駅',
    alternatives: ['えき'],
    explanation: 'Station.',
  }
  const exercise = { ...listening, questions: [typed, question] }
  const item = { ...station, exercises: [exercise] }
  assert.deepEqual(parse(item).items[0], item)
  for (const change of [
    { input: 'romaji' },
    { answer: 'Station' },
    { answer: '...' },
    { alternatives: ['station'] },
    { alternatives: Array(21).fill('えき') },
    { distractors: ['町'] },
  ])
    assert.throws(() =>
      parse({ ...station, exercises: [{ ...listening, questions: [{ ...typed, ...change }] }] }),
    )
  assert.throws(() =>
    parse({
      ...station,
      exercises: [{ ...cloze, questions: [{ ...typed, prompt: 'ここは___です。' }] }],
    }),
  )
  const forms = [typed.answer, ...typed.alternatives]
  for (const answer of ['駅', 'えき。', '　エキ ！', 'ｴｷ']) assert.ok(matchesJapanese(answer, forms))
  for (const answer of ['', 'え', 'えきです', '駅前', 'eki', '。'])
    assert.ok(!matchesJapanese(answer, forms))
})

test('same identities use the latest eligible definition for each level and unlock across levels', () => {
  const older = packSchema.parse({ ...modern, level: 'N4', items: [{ ...station, note: 'Earlier' }] })
  const newer = packSchema.parse({
    ...modern,
    id: 'updated',
    level: 'N4',
    items: [{ ...station, note: 'Later', requires: [{ kind: 'word', jp: '電車', kana: 'でんしゃ' }] }],
  })
  const rows = catalog([older, newer])
  const note = (items: LibraryItem[]) => items.find((i) => i.key === identity(station))!.note
  assert.equal(note(resolveEntries(rows, (i) => i.level === 'N5')), station.note)
  assert.equal(note(resolveEntries(rows, (i) => i.level === 'N4')), 'Later')
  const beginner = preparePractice(rows, 'N5'),
    advanced = preparePractice(rows, 'N4')
  const before = new Map(),
    after = known(by('電車'))
  assert.equal(note(beginner(before)), station.note)
  assert.equal(beginner(before), beginner(after))
  assert.equal(note(advanced(before)), 'Earlier')
  assert.equal(note(advanced(after)), 'Later')
  assert.equal(advanced(after).filter((i) => i.key === identity(station)).length, 1)
})

test('mini-lessons respect exercise prerequisites, playback support and the current mode', () => {
  const item: LibraryItem = { ...by('電車'), exercises: [listening, { ...cloze, requires: [key] }] }
  assert.equal(afterLesson(item, new Map(), 'Normal', true)?.exercise, listening)
  assert.equal(afterLesson(item, new Map(), 'Silent', true)?.skill, 'Recall')
  assert.equal(afterLesson(item, new Map(), 'Headphones', false)?.skill, 'Recall')
  assert.equal(afterLesson(item, known(station), 'Silent', true)?.skill, 'Grammar')
  assert.equal(afterLesson(item, known(station), 'Headphones', true)?.skill, 'Listening')
})

test('level ceilings protect earlier editions, prevent premature introductions, and retain lower-level review', () => {
  const variants = packSchema.parse({
    ...modern,
    level: 'N4',
    items: [
      { ...station, note: 'Alternate' },
      { ...by('電車'), level: 'N3' },
    ],
  })
  const lower = library([variants], 'N5')
  assert.equal(lower.find((i) => identity(i) === identity(station))!.note, station.note)
  const all = library([variants])
  const advanced = all.filter((i) => i.sourcePack === 'test')
  assert.deepEqual(
    advanced.map((i) => i.level),
    ['N4', 'N3'],
  )
  const neutral = { ...by('店'), sourcePack: 'old' }
  const pool = [...advanced, neutral]
  const now = Date.now()
  assert.equal(choose(pool, new Map(), 'Normal', true, []).item, neutral)
  assert.equal(choose(pool, new Map(), 'Normal', true, [], now, 'N4').item, advanced[0])
  assert.equal(
    choose(advanced, new Map(), 'Normal', true, [identity(station)], now, 'N3').item,
    advanced[1],
  )
  const old = record(new Map(), neutral, 'Reading', 'missed', new Date(now - 1e7))
  assert.equal(choose(pool, old, 'Normal', true, [], now, 'N3').item, neutral)
  assert.equal(choose(pool, known(station), 'Silent', false, [], now, 'N5').item, neutral)
  assert.throws(() => choose(advanced, new Map(), 'Silent', false, [], now, 'N5'), /eligible/)
})

test('individual and shared pattern prerequisites apply across imports without blocking manual access', () => {
  const grammar = starter.items.find((i) => i.pattern === 'N はどこですか')!
  const item: LibraryItem = { ...by('電車'), requires: [key, { pattern: grammar.pattern! }] }
  const knownWord = known(station)
  const once = record(knownWord, grammar, 'Grammar', 'independent')
  const twice = record(once, grammar, 'Grammar', 'independent')
  assert.equal(readyFor(once, item), false)
  assert.equal(readyFor(parseData(exportData(twice)), item), true)
  const alternative = by('地図')
  assert.equal(choose([item, alternative], once, 'Silent', false, []).item, alternative)
  assert.equal(choose([item, alternative], twice, 'Silent', false, []).item, item)
  const exercise = { ...cloze, requires: [key] }
  const card = { ...by('電車'), exercises: [exercise] }
  const practiced = record(new Map(), card, 'Reading', 'independent')
  const first = choose([card], practiced, 'Silent', false, [])
  assert.notEqual(first.skill, 'Grammar')
  const complete = record(
    record(practiced, card, 'Recall', 'independent'),
    station,
    'Reading',
    'independent',
  )
  const choice = choose([card], record(complete, station, 'Reading', 'independent'), 'Silent', false, [])
  assert.equal(choice.skill, 'Grammar')
  assert.equal(choice.exercise, exercise)
})

test('listening honors modes, device voices and recordings, including in the scheduler', () => {
  const audio = { ...listening, recording: 'clip' }
  const item: LibraryItem = { ...by('切符'), exercises: [audio], recordings: { clip: 'test' } }
  assert.equal(playable(listening, 'Headphones', false), false)
  assert.equal(playable(audio, 'Silent', true), false)
  assert.equal(playable(audio, 'Headphones', false), true)
  const p = record(new Map(), item, 'Reading', 'independent')
  assert.equal(choose([item], p, 'Headphones', false, []).exercise, audio)
  assert.notEqual(choose([item], p, 'Silent', true, []).skill, 'Listening')
  assert.notEqual(
    choose([{ ...item, recordings: undefined, exercises: [listening] }], p, 'Headphones', false, [])
      .skill,
    'Listening',
  )
  assert.equal(
    choose([{ ...item, exercises: [listening] }], p, 'Headphones', true, []).exercise,
    listening,
  )
})
