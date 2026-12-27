import assert from 'node:assert/strict'
import test from 'node:test'
import { catalog, library, preparePractice } from '../src/content'
import { checks, inJapanese, kinds, memoryQuestion, memoryRound, spoken } from '../src/memory'
import { choiceKey, identity, record, type LibraryItem, type Pack, type Profile } from '../src/model'

const all = library([])
const sample = (jp: string) => all.find((i) => i.jp === jp)!
const station = sample('駅はどこですか')
const phrases = all.filter((i) => i.kind === 'phrase' || i.kind === 'construction')

test('a mixed round covers each available skill once and keeps silent checks text-only', () => {
  const questions = memoryRound('mixed', all, new Map(), true)
  assert.deepEqual(questions.map((q) => q.kind).sort(), [...kinds].sort())
  assert.deepEqual(questions.map((q) => checks[q.kind].skill).sort(), [
    'Listening',
    'Listening',
    'Reading',
    'Reading',
    'Reading',
    'Recall',
  ])
  const quiet = memoryRound('mixed', all, new Map(), false)
  assert.deepEqual(quiet.map((q) => q.kind).sort(), ['kana', 'kanji', 'read', 'translate'])
  for (const kind of kinds.filter(spoken)) assert.deepEqual(memoryRound(kind, all, new Map(), false), [])
})

test('focused rounds use distinct questions and unambiguous options, including both kana scripts', () => {
  for (const kind of kinds) {
    const round = memoryRound(kind, all, new Map(), true)
    assert.equal(round.length, 6)
    assert.equal(new Set(round.map((q) => choiceKey(q.item.jp))).size, 6)
    if (kind === 'kana')
      assert.equal(round.filter((q) => /\p{Script=Hiragana}/u.test(q.item.jp)).length, 3)
    for (const q of round) {
      assert.equal(q.kind, kind)
      assert.equal(q.answer, inJapanese(kind) ? q.item.jp : q.item.en)
      assert.equal(q.options.filter((o) => o.text === q.answer).length, 1)
      assert.equal(new Set(q.options.map((o) => choiceKey(o.text))).size, 6)
      if (kind === 'kana') for (const o of q.options) assert.match(o.text, /^[a-z]+$/i)
      else if (kind === 'kanji') assert.match(q.item.jp, /^\p{Script=Han}$/u)
      else {
        assert.ok(phrases.includes(q.source))
        if (inJapanese(kind)) {
          assert.deepEqual(
            q.options.map((o) => o.text),
            q.options.map((o) => o.item?.jp),
          )
          assert.equal(new Set(q.options.map((o) => choiceKey(o.item!.kana))).size, 6)
        }
      }
    }
    const next = memoryRound(kind, all, new Map(), true, round)
    assert.ok(next.every((q) => !round.some((prev) => prev.source === q.source)))
  }
})

test('memory choices honor the requested count and exclude alternate spellings and homophones', () => {
  const source = { ...sample('ち'), choices: ['ti', 'chi', 'Small tsu', 'ki'], optionCount: 2 }
  assert.deepEqual(
    memoryQuestion('kana', source, all, false)
      .options.map((o) => o.text)
      .sort(),
    ['chi', 'ki'],
  )
  const two = { ...station, optionCount: 2 }
  assert.equal(
    memoryQuestion('kanji', { ...sample('山'), optionCount: 2 }, all, false).options.length,
    2,
  )
  assert.equal(memoryQuestion('translate', two, phrases, true).options.length, 2)
  const base: LibraryItem = {
    ...station,
    generator: undefined,
    jp: '橋です',
    kana: 'はしです',
    en: 'It’s a bridge.',
    alternatives: ['はしだ'],
  }
  const peers = [
    base,
    { ...base, jp: '箸です', en: 'They are chopsticks.', alternatives: undefined },
    { ...base, jp: '橋だ', kana: 'はしだ', en: 'Bridge.', alternatives: undefined },
    { ...base, jp: '橋ですね', kana: 'はしですね', en: 'It is a bridge', alternatives: undefined },
    station,
  ]
  for (const kind of ['read', 'translate', 'transcribe', 'listen'] as const) {
    const choices = memoryQuestion(kind, base, peers, false).options
    assert.deepEqual(
      choices.map((o) => o.text).sort(),
      [base, station].map((i) => (inJapanese(kind) ? i.jp : i.en)).sort(),
    )
  }
})

test('parallel translations from a generator stay paired and score the original entry', () => {
  for (const item of phrases.filter((i) => i.generator)) {
    const q = memoryQuestion('translate', item, phrases, true)
    assert.notEqual(q.item.jp, item.jp)
    assert.equal(q.source, item)
    assert.equal(q.options.length, 6)
    assert.equal(q.options.filter((o) => o.item!.en === q.item.en).length, 1)
    assert.equal(q.options.find((o) => o.text === q.answer)?.item?.kana, q.item.kana)
    const result = record(new Map(), q.source, checks[q.kind].skill, 'independent')
    assert.ok(result.has(identity(item)))
    assert.equal(result.get(identity(q.item)), undefined)
  }
})

test('eligible items, weak skills and the current target guide what is tested', () => {
  const pack: Pack = {
    format: 'japanese-pack/2',
    id: 'custom',
    title: 'Special material',
    version: 1,
    items: [
      { ...station, level: 'N3', en: 'Where is the new station?' },
      { ...sample('すみません'), requires: [{ pattern: 'New pattern' }], en: 'Pardon me' },
    ],
  }
  const profile: Profile = record(new Map(), station, 'Listening', 'missed')
  const pool = preparePractice(catalog([pack]), 'N5')(profile)
  assert.ok(pool.every((i) => i.sourcePack !== 'custom'))
  const round = memoryRound('listen', pool, profile, true)
  assert.equal(identity(round[0].source), identity(station))
  assert.ok(round.every((q) => q.source.sourcePack !== 'custom'))
  assert.ok(
    round.every((q) =>
      q.options.every((o) => !['Pardon me', 'Where is the new station?'].includes(o.text)),
    ),
  )
  const latest = preparePractice(catalog([pack]), 'N3')(profile)
  assert.equal(memoryRound('listen', latest, profile, true)[0].source.en, 'Where is the new station?')
})
