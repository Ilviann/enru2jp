import assert from 'node:assert/strict'
import test from 'node:test'
import { answers, catalog, preparePractice } from '../src/content'
import { checks, inJapanese, kinds, memoryRound, prepareMemory, spoken } from '../src/memory'
import { choiceKey, identity, record, type LibraryItem, type Pack, type Profile } from '../src/model'
import { all, learned, locations, sample, station, studied } from './memoryFixtures'

const deck = prepareMemory(all, learned(...studied))
const directions = ['read', 'translate', 'transcribe', 'listen'] as const
const textOptions = (q: { options: { text: string }[] }) => q.options.map((o) => o.text).sort()

test('a mixed round covers each available skill once and keeps silent checks text-only', () => {
  const questions = memoryRound('mixed', deck, true)
  assert.deepEqual(questions.map((q) => q.kind).sort(), [...kinds].sort())
  assert.deepEqual(questions.map((q) => checks[q.kind].skill).sort(), [
    'Listening',
    'Listening',
    'Reading',
    'Reading',
    'Reading',
    'Recall',
  ])
  const quiet = memoryRound('mixed', deck, false)
  assert.deepEqual(quiet.map((q) => q.kind).sort(), ['kana', 'kanji', 'read', 'translate'])
  for (const kind of kinds.filter(spoken)) assert.deepEqual(memoryRound(kind, deck, false), [])
})

test('focused rounds use distinct questions and unambiguous options, including both kana scripts', () => {
  for (const kind of kinds) {
    const round = memoryRound(kind, deck, true)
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
        assert.ok(studied.includes(q.source))
        if (inJapanese(kind)) {
          assert.deepEqual(
            q.options.map((o) => o.text),
            q.options.map((o) => o.item?.jp),
          )
          assert.equal(new Set(q.options.map((o) => choiceKey(o.item!.kana))).size, 6)
        }
      }
    }
    const next = memoryRound(kind, deck, true, round)
    assert.ok(next.every((q) => !round.some((prev) => prev.source === q.source)))
  }
})

test('empty profiles, recent introductions and practice in other skills never unlock a check', () => {
  let profile: Profile = new Map()
  for (const kind of [...kinds, 'mixed'] as const)
    assert.deepEqual(memoryRound(kind, prepareMemory(all, profile), true), [])
  for (const item of studied) {
    profile = record(profile, item, 'Reading', 'independent')
    profile = record(profile, item, 'Listening', 'independent')
    profile = record(profile, item, 'Listening', 'independent')
  }
  profile = record(profile, sample('山'), 'Reading', 'assisted')
  profile = record(profile, sample('あ'), 'Reading', 'missed')
  assert.deepEqual(prepareMemory(all, profile).available, [])
  // The domain, theme and shared pattern may be strong after one attempt per card.
  for (const item of [station, sample('宝箱はどこですか')])
    profile = record(profile, item, 'Grammar', 'independent')
  assert.deepEqual(prepareMemory(all, profile).available, [])
})

test('symbol checks shrink to distinct familiar answers and never borrow free-form or starter distractors', () => {
  for (const [kind, first, second] of [
    ['kana', 'ち', 'き'],
    ['kanji', '山', '木'],
  ] as const) {
    const source = { ...sample(first, kind), choices: ['unknown', 'unseen'] }
    const peer = sample(second, kind)
    const pool = [source, peer, ...all.filter((i) => i.jp !== first && i.jp !== second)]
    const tooSmall = prepareMemory(pool, learned(source))
    assert.deepEqual(tooSmall.available, [])
    const ready = prepareMemory(pool, learned(source, peer))
    assert.deepEqual(ready.available, [kind])
    const round = memoryRound(kind, ready, true)
    assert.equal(round.length, 2)
    for (const q of round) assert.deepEqual(textOptions(q), [source.en, peer.en].sort())
    assert.equal(memoryRound('mixed', ready, false).length, 1)
    // An ordinary quiz can still use the pack's suggested answers.
    assert.ok(answers(source, []).includes('unseen'))
    const reduced = { ...source, choices: ['unknown'], optionCount: 2 }
    const extra = sample(kind === 'kana' ? 'さ' : '人', kind)
    const three = [reduced, peer, extra]
    const limited = memoryRound(kind, prepareMemory(three, learned(...three)), true)
    assert.equal(limited.find((q) => q.source === reduced)!.options.length, 2)
  }
  for (const [a, b] of [
    ['あ', 'ア'],
    ['じ', 'ぢ'],
    ['お', 'を'],
  ])
    assert.deepEqual(prepareMemory(all, learned(sample(a), sample(b))).available, [])
})

test('an equivalent kana spelling, alias or translation cannot stand in for a wrong answer', () => {
  const base: LibraryItem = {
    ...station,
    key: undefined,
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
  const known = prepareMemory(peers, learned(...peers))
  for (const kind of directions) {
    const q = memoryRound(kind, known, true).find((q) => q.source === base)!
    assert.deepEqual(textOptions(q), [base, station].map((i) => (inJapanese(kind) ? i.jp : i.en)).sort())
  }
  assert.deepEqual(prepareMemory(peers.slice(0, 2), learned(...peers)).available, [])
})

test('generated prompts and options need a familiar source, pattern, fixed words and substitutions', () => {
  const [model, where, school, park] = locations
  const allowed = [model, where, school, park]
  const profile = learned(...allowed)
  const noPattern = new Map(profile)
  noPattern.delete(identity({ kind: 'syntax', jp: model.pattern!, kana: '' }))
  const noSource = new Map(profile)
  noSource.delete(identity(model))
  for (const incomplete of [noPattern, noSource, learned(model, school, park), learned(model, where)]) {
    assert.deepEqual(prepareMemory(all, incomplete).available, [])
    // A second learned phrase enables the check but never the rejected generator.
    const extra = sample('すみません')
    const withPeer = new Map([...incomplete, ...learned(extra)])
    const menu = prepareMemory(all, withPeer)
    if (incomplete === noSource) assert.deepEqual(menu.available, [])
    else
      for (const kind of directions) {
        const expected = [model, extra].map((i) => (inJapanese(kind) ? i.jp : i.en)).sort()
        const round = memoryRound(kind, menu, true)
        assert.equal(round.length, 2)
        for (const q of round) {
          assert.equal(q.item, q.source)
          assert.deepEqual(textOptions(q), expected)
        }
      }
  }
  const menu = prepareMemory(all, profile)
  for (const kind of directions) {
    const [q] = memoryRound(kind, menu, true)
    assert.equal(q.source, model)
    assert.ok(['学校はどこですか', '公園はどこですか'].includes(q.item.jp))
    assert.deepEqual(
      textOptions(q),
      inJapanese(kind)
        ? ['駅はどこですか', '学校はどこですか', '公園はどこですか'].sort()
        : ['Where is the station?', 'Where is the school?', 'Where is the park?'].sort(),
    )
    if (inJapanese(kind))
      assert.equal(q.options.find((o) => o.text === q.answer)?.item?.kana, q.item.kana)
    const result = record(profile, q.source, checks[kind].skill, 'independent')
    assert.ok(result.has(identity(model)))
    assert.equal(result.get(identity(q.item)), undefined)
  }
  assert.equal(model.generator!.slots[0].length, 10)
})

test('two-slot generators use only learned combinations and clamp to a single safe substitution', () => {
  const source = sample('私は学生です')
  const mother = sample('母', 'word')
  const father = sample('父', 'word')
  const doctor = sample('医者', 'word')
  assert.deepEqual(prepareMemory(all, learned(source, mother, father)).available, [])
  const small = prepareMemory(all, learned(source, mother, doctor))
  const [q] = memoryRound('translate', small, true)
  assert.equal(q.item.jp, '母は医者です')
  assert.deepEqual(textOptions(q), [source.jp, '母は医者です'].sort())
  const larger = prepareMemory(all, learned(source, mother, father, doctor))
  assert.deepEqual(
    textOptions(memoryRound('translate', larger, true)[0]),
    [source.jp, '母は医者です', '父は医者です'].sort(),
  )
})

test('word readings, installed entries and unchanged grammar are required even for imported templates', () => {
  const source = sample('昨日は雨でした')
  const slot = source.generator!.slots[1]
  const custom: LibraryItem = {
    ...source,
    generator: {
      ...source.generator!,
      slots: [
        [
          ['一日[いちにち]', 'all day'],
          ['明日[あした]', 'tomorrow'],
        ],
        slot,
      ],
    },
  }
  const sameSpelling = all.filter((i) => i.kind === 'word' && i.jp === '一日')
  const correct = sameSpelling.find((i) => i.kana === 'いちにち')!
  const wrong = sameSpelling.find((i) => i.kana === 'ついたち')!
  const snow = sample('雪', 'word')
  const pool = [custom, snow, ...sameSpelling]
  assert.deepEqual(prepareMemory(pool, learned(source, snow, wrong)).available, [])
  const profile = learned(source, snow, correct)
  assert.deepEqual(prepareMemory([custom, snow], profile).available, [])
  const menu = prepareMemory(pool, profile)
  assert.equal(memoryRound('read', menu, true)[0].item.kana, 'いちにちはゆきでした')
  for (const jp of ['{0}|も|{1}|でした', '{0}|は|{1}|です', '{0}|は|{1}|だった']) {
    const changed = { ...custom, generator: { ...custom.generator!, jp } }
    assert.deepEqual(prepareMemory([changed, snow, correct], profile).available, [])
  }
  const multi = {
    ...custom,
    generator: {
      ...custom.generator!,
      slots: [
        [
          ['一日[いちにち]|だけ', 'only one day'],
          ['明日[あした]', 'tomorrow'],
        ],
        slot,
      ],
    },
  } as LibraryItem
  assert.deepEqual(prepareMemory([multi, snow, correct], profile).available, [])
})

test('a fixed verb needs a familiar dictionary entry and a kanji card cannot teach a word', () => {
  const source = sample('バスで学校に行きます')
  const bus = sample('バス', 'word')
  const stationKanji = sample('駅', 'kanji')
  const stationWord = sample('駅', 'word')
  const go = sample('行く', 'word')
  for (const partial of [
    [source, bus, stationKanji, go],
    [source, bus, stationWord],
  ])
    assert.deepEqual(prepareMemory(all, learned(...partial)).available, [])
  const [q] = memoryRound('translate', prepareMemory(all, learned(source, bus, stationWord, go)), true)
  assert.equal(q.item.jp, 'バスで駅に行きます')
})

test('every starter model needs learned vocabulary and keeps its verified translations paired', () => {
  const vocabulary = learned(...all.filter((i) => i.kind === 'word'))
  const authored = new Set(all.map((i) => choiceKey(i.jp)))
  let varied = 0
  for (const model of all.filter((i) => i.generator)) {
    const sourceOnly = learned(model)
    assert.deepEqual(prepareMemory(all, sourceOnly).available, [], model.jp)
    const menu = prepareMemory(all, new Map([...sourceOnly, ...vocabulary]))
    const round = memoryRound('translate', menu, true)
    if (!round.length) continue
    const [q] = round
    assert.equal(round.length, 1)
    assert.equal(q.source, model)
    assert.equal(q.options.filter((o) => o.item!.en === q.item.en).length, 1)
    assert.equal(q.options.find((o) => o.text === q.answer)?.item?.kana, q.item.kana)
    for (const option of q.options) {
      if (option.item !== model) assert.ok(!authored.has(choiceKey(option.text)), option.text)
    }
    if (q.item.jp !== model.jp) varied++
  }
  assert.ok(varied > 0)
})

test('a generated version of another card never bypasses its own learning record', () => {
  const other = sample('宝箱はどこですか')
  const entries = [station, sample('どこ'), sample('宝箱', 'word')]
  assert.deepEqual(prepareMemory(all, learned(...entries)).available, [])
  // The other model may be installed but outside the current practice pool.
  assert.deepEqual(prepareMemory(entries, learned(...entries, other), all).available, [])
  const partial = prepareMemory(all, learned(...entries, sample('公園', 'word')))
  for (const kind of directions) {
    const [q] = memoryRound(kind, partial, true)
    assert.equal(q.item.jp, '公園はどこですか')
    assert.ok(!textOptions(q).includes(inJapanese(kind) ? other.jp : other.en))
  }
  const both = prepareMemory(all, learned(...entries, other))
  assert.deepEqual(
    memoryRound('read', both, true)
      .map((q) => q.source.jp)
      .sort(),
    [station.jp, other.jp].sort(),
  )
})

test('all words inside a multi-tile slot must be familiar and its grammar must match the model', () => {
  const model = sample('机の上に本があります')
  const words = ['箱', '中', '鍵', 'ある'].map((jp) => sample(jp, 'word'))
  for (const skip of words) {
    const profile = learned(model, ...words.filter((item) => item !== skip))
    assert.deepEqual(prepareMemory(all, profile).available, [])
  }
  const profile = learned(model, ...words)
  const [q] = memoryRound('translate', prepareMemory(all, profile), true)
  assert.equal(q.item.jp, '箱の中に鍵があります')
  assert.deepEqual(textOptions(q), [model.jp, q.item.jp].sort())
  const changed = structuredClone(model)
  changed.generator!.slots[0][2][0] = '箱[はこ]|と|中[なか]'
  assert.deepEqual(prepareMemory([changed, ...words], profile).available, [])
  const uncertain = { ...model, jpReadings: undefined }
  assert.deepEqual(prepareMemory([uncertain, ...words], profile).available, [])
})

test('conjugations reuse the learned verb and the model’s exact form', () => {
  const model = sample('肉は食べません')
  const tomorrow = sample('明日', 'word')
  const swim = sample('泳ぐ', 'word')
  assert.deepEqual(prepareMemory(all, learned(model, tomorrow)).available, [])
  const profile = learned(model, tomorrow, swim)
  const [q] = memoryRound('listen', prepareMemory(all, profile), true)
  assert.equal(q.item.jp, '明日は泳ぎません')
  assert.equal(q.item.kana, 'あしたはおよぎません')
  assert.equal(q.item.en, 'I won’t swim tomorrow')
  const past = structuredClone(model)
  past.generator!.slots[1][0][0] = '泳[およ]ぎました'
  assert.deepEqual(prepareMemory([past, tomorrow, swim], profile).available, [])
})

test('an all-kana template still needs the exact learned word and a familiar model', () => {
  const model: LibraryItem = {
    ...station,
    key: undefined,
    jp: 'ここです',
    kana: 'ここです',
    parts: ['ここ', 'です'],
    en: 'It is here.',
    pattern: 'Place + です',
    generator: {
      jp: '{0}|です',
      en: 'It is {0}.',
      slots: [
        [
          ['そこ', 'there'],
          ['あそこ', 'over there'],
        ],
      ],
    },
  }
  const there = sample('そこ', 'word')
  const pool = [model, there, sample('あそこ', 'word')]
  assert.deepEqual(prepareMemory(pool, learned(model)).available, [])
  const [q] = memoryRound('translate', prepareMemory(pool, learned(model, there)), true)
  assert.equal(q.item.jp, 'そこです')
  assert.deepEqual(textOptions(q), [model.jp, q.item.jp].sort())
})

test('a known word above the current target or behind a prerequisite cannot enter a variation', () => {
  const [model, where, school, park] = locations
  const guarded = { ...school, requires: [{ pattern: 'Advanced' }] }
  const high = { ...park, level: 'N3' as const }
  const items = [model, where, guarded, high]
  const profile = learned(...items)
  const easy = preparePractice(items, 'N5')(profile)
  assert.deepEqual(prepareMemory(easy, profile).available, [])
  const eligible = preparePractice(items, 'N3')(profile)
  const deck = prepareMemory(eligible, profile)
  assert.deepEqual(deck.learned, [model, where, high])
  const [q] = memoryRound('translate', deck, true)
  assert.deepEqual(textOptions(q), [model.jp, '公園はどこですか'].sort())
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
  const other = sample('すみません')
  let profile = learned(station, other)
  profile = record(profile, station, 'Listening', 'missed')
  profile = record(profile, other, 'Listening', 'independent')
  const pool = preparePractice(catalog([pack]), 'N5')(profile)
  assert.ok(pool.every((i) => i.sourcePack !== 'custom'))
  const round = memoryRound('listen', prepareMemory(pool, profile), true)
  assert.equal(identity(round[0].source), identity(station))
  assert.ok(round.every((q) => q.source.sourcePack !== 'custom'))
  assert.ok(
    round.every((q) =>
      q.options.every((o) => !['Pardon me', 'Where is the new station?'].includes(o.text)),
    ),
  )
  const latest = preparePractice(catalog([pack]), 'N3')(profile)
  assert.equal(
    memoryRound('listen', prepareMemory(latest, profile), true)[0].source.en,
    'Where is the new station?',
  )
})
