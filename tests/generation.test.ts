import test from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../src/content'
import { assembly, matchesAssembly } from '../src/assembly'
import { asExample, combinations, generatorSchema, newPhrase, phraseAt, vary } from '../src/generation'
import { dailyActivity } from '../src/memoryPhrases'
import {
  choiceKey,
  exportData,
  identity,
  packSchema,
  readingParts,
  record,
  type Item,
} from '../src/model'
import { initial, practiced } from '../src/store'
import { all, learned, sample } from './memoryFixtures'

const cards: Item[] = starter.items.filter((i) => i.kind === 'construction')
const station = cards.find((i) => i.jp === '駅はどこですか')!

test('all starter constructions generate aligned Japanese, kana, tiles and English on demand', () => {
  const unique = new Set<string>()
  assert.equal(cards.length, 159)
  for (const item of cards) {
    const g = item.generator!
    assert.ok(g, item.jp)
    const forms = new Set<string>()
    for (let n = 0; n < combinations(g); n++) {
      const phrase = { ...item, ...phraseAt(g, n) }
      assert.equal(phrase.jp, phrase.parts.join(''))
      assert.equal(
        readingParts(phrase)
          .map((p) => p.reading ?? p.text)
          .join(''),
        phrase.kana,
      )
      assert.ok(phrase.en.split(' ').length > 1, phrase.en)
      assert.doesNotMatch(phrase.en + phrase.jp, /[=|{}[\]]|undefined/u)
      const example = asExample(phrase)
      assert.equal(example.readings?.length ?? 0, (phrase.jp.match(/\p{Script=Han}+/gu) ?? []).length)
      assert.match(example.example, /[。？！]$/u)
      assert.match(example.translation, /[.?!]$/u)
      if (![item.jp, item.example].some((s) => choiceKey(s) === choiceKey(phrase.jp)))
        forms.add(phrase.jp)
      unique.add(phrase.jp)
    }
    assert.ok(forms.size >= 2, item.jp)
    const first = newPhrase(item)!
    assert.ok(forms.has(first.jp))
    assert.notEqual(newPhrase(item, first.jp)!.jp, first.jp)
    for (const direction of ['en', 'ja'] as const) {
      const exercise = assembly(first, starter.items, direction)
      assert.equal(exercise.lang, direction)
      assert.ok(matchesAssembly(first, exercise, exercise.solution))
      assert.ok(exercise.tiles.length >= 2 * exercise.solution.length)
    }
  }
  assert.ok(unique.size >= 1900)
})

test('Japanese verb forms stay paired with the correct English tense and short requests use the right counter', () => {
  function check(pattern: string, jp: string, kana: string, en: string) {
    const frame = cards.find((i) => i.pattern === pattern)!.generator!
    const phrase = Array.from({ length: combinations(frame) }, (_, i) => phraseAt(frame, i)).find(
      (p) => p.jp === jp,
    )
    assert.equal(phrase?.en, en)
    assert.equal(phrase?.kana, kana)
  }
  check('Vている · in progress', '今泳いでいます', 'いまおよいでいます', 'I’m swimming now')
  check('Vた · plain past', 'もう歌った', 'もううたった', 'I already sang')
  check(
    'Vたり Vたりする',
    '泳いだり踊ったりします',
    'およいだりおどったりします',
    'I do things like swim and dance',
  )
  check('お・ご · polite prefixes', 'ご趣味は何ですか', 'ごしゅみはなんですか', 'What is your hobby?')
  check(
    '〜くて · joining adjectives',
    'このうどんは安くておいしいです',
    'このうどんはやすくておいしいです',
    'This udon is cheap and delicious',
  )
  check(
    'Vなかった · plain past negative',
    '昨日は走らなかった',
    'きのうははしらなかった',
    'I didn’t run yesterday',
  )
  check(
    'N を + counter + ください',
    '切符を三枚ください',
    'きっぷをさんまいください',
    'Three tickets, please',
  )
  check(
    'で · means',
    '電車で学校に行きます',
    'でんしゃでがっこうにいきます',
    'I go to the school by train',
  )
})

test('variation keeps placement, authored practice and portable progress anchored to their original entry', () => {
  const base = { item: station, skill: 'Grammar' as const }
  assert.equal(vary({ ...base, teach: true }).sentence, undefined)
  assert.equal(vary({ ...base, skill: 'Reading' }).sentence, undefined)
  const varied = vary(base)
  assert.equal(varied.item, station)
  assert.notEqual(varied.sentence!.jp, station.jp)
  const state = practiced(initial(), varied.item, varied.skill, 'independent', false)
  assert.ok(state.profile.has(identity(station)))
  assert.equal(state.profile.has(identity(varied.sentence!)), false)
  const file = exportData(state.profile)
  assert.equal(file.elements.find((s) => s.kind === 'syntax')?.skills.Grammar?.attempts, 1)
  assert.doesNotMatch(JSON.stringify(file), /generator|slots|parts/)
})

test('daily lessons introduce missing words before a new or previously attempted sentence', () => {
  const topic = sample('今日は休みです')
  const today = sample('今日', 'word')
  const dayOff = sample('休み', 'word')
  const lesson = { item: topic, skill: 'Reading' as const, teach: true }
  const build = { item: topic, skill: 'Grammar' as const }
  let early = record(new Map(), topic, 'Reading', 'independent')
  early = record(record(early, topic, 'Grammar', 'independent'), topic, 'Grammar', 'missed')
  for (const [activity, profile] of [
    [lesson, new Map()],
    [build, early],
  ] as const) {
    const first = dailyActivity(activity, all, profile)
    assert.deepEqual(first, { item: today, skill: 'Reading', teach: true })
    const one = record(profile, today, 'Reading', 'independent')
    assert.deepEqual(dailyActivity(activity, all, one), { item: dayOff, skill: 'Reading', teach: true })
    const both = record(one, dayOff, 'Reading', 'independent')
    assert.equal(dailyActivity(activity, all, both), activity)
    // Missing or ineligible definitions cannot be taught out of the full catalog.
    assert.equal(dailyActivity(activity, [topic], profile, all), activity)
  }
})

test('daily sentence building rehearses the taught wording until it can verify a variation', () => {
  const topic = sample('今日は休みです')
  const thursday = sample('木曜日', 'word')
  const dayOff = sample('休み', 'word')
  const today = sample('今日', 'word')
  const original = structuredClone(topic.generator)
  for (const buildIn of ['ja', 'en'] as const) {
    const activity = { item: topic, skill: 'Grammar' as const, buildIn }
    for (const profile of [
      learned(topic),
      learned(topic, dayOff),
      learned(topic, thursday),
      record(learned(topic, dayOff), thursday, 'Reading', 'independent'),
      record(learned(thursday, dayOff, today), topic, 'Reading', 'independent'),
    ]) {
      assert.equal(dailyActivity(activity, all, profile), activity)
    }
    const profile = learned(topic, thursday, dayOff)
    const safe = dailyActivity(activity, all, profile)
    assert.equal(safe.item, topic)
    assert.equal(safe.buildIn, buildIn)
    assert.equal(safe.sentence?.en, 'Thursday is a day off')
    assert.deepEqual(safe.sentence?.parts, ['木曜日', 'は', '休み', 'です'])
    assert.equal(dailyActivity(activity, [topic, thursday], profile, all), activity)
    assert.equal(dailyActivity({ ...activity, teach: true }, all, profile).sentence, undefined)
    assert.equal(dailyActivity({ ...activity, skill: 'Reading' }, all, profile).sentence, undefined)
    assert.deepEqual(topic.generator, original)
  }
})

test('a longer noun phrase unlocks only with the linking grammar and every word', () => {
  const topic = sample('今日は休みです')
  const link = sample('これは母のかばんです')
  const words = ['木曜日', '試験', '日'].map((jp) => sample(jp, 'word'))
  const activity = { item: topic, skill: 'Grammar' as const }
  for (const missing of [link, ...words]) {
    const rest = [topic, link, ...words].filter((card) => card !== missing)
    const profile = learned(...rest, sample('日', 'kanji'))
    assert.equal(dailyActivity(activity, all, profile), activity)
    assert.equal(
      dailyActivity(activity, all, record(profile, missing, 'Reading', 'independent')),
      activity,
    )
  }
  const profile = learned(topic, link, ...words)
  const complete = dailyActivity(activity, all, profile)
  assert.equal(complete.sentence?.en, 'Thursday is the day of the exam')
  assert.equal(complete.sentence?.kana, 'もくようびはしけんのひです')
  assert.deepEqual(complete.sentence?.parts, ['木曜日', 'は', '試験', 'の', '日', 'です'])
  assert.equal(dailyActivity(activity, [topic, ...words], profile, all), activity)
  const withoutPattern = new Map(profile)
  withoutPattern.delete(identity({ kind: 'syntax', jp: link.pattern!, kana: '' }))
  assert.equal(dailyActivity(activity, all, withoutPattern), activity)
})

test('recommendations cannot recreate a locked card or use a word with an unknown reading', () => {
  const model = sample('駅はどこですか')
  const treasure = sample('宝箱', 'word')
  const where = sample('どこ', 'word')
  const school = sample('学校', 'word')
  const other = sample('宝箱はどこですか')
  const activity = { item: model, skill: 'Grammar' as const }
  const pool = [model, treasure, where, school]
  const catalog = [...pool, other]
  const profile = learned(model, treasure, where)
  assert.equal(dailyActivity(activity, pool, profile, catalog), activity)
  const wrong = learned(model, treasure, where, { ...school, kana: 'がくこう' })
  assert.equal(dailyActivity(activity, pool, wrong, catalog), activity)
  const complete = learned(...pool)
  assert.equal(dailyActivity(activity, pool, complete, catalog).sentence?.jp, '学校はどこですか')
  const missingPattern = new Map(complete)
  missingPattern.delete(identity({ kind: 'syntax', jp: model.pattern!, kana: '' }))
  assert.equal(dailyActivity(activity, pool, missingPattern, catalog), activity)
})

test('imported generators reject unsafe or ambiguous substitutions and work with both tile directions', () => {
  const frame = {
    jp: '{0}|で|{1}|を|飲[の]みます',
    en: 'I drink {1} at {0}',
    slots: [
      [
        ['駅[えき]', 'the station'],
        ['学校[がっこう]', 'school'],
      ],
      [
        ['水[みず]', 'water'],
        ['コーヒー', 'coffee'],
      ],
    ],
  }
  const pack = {
    format: 'japanese-pack/2',
    id: 'generation',
    title: 'At the station',
    version: 1,
    items: [{ ...station, generator: frame }],
  }
  const parsed: Item = packSchema.parse(pack).items[0]
  const tiny = {
    ...parsed,
    generator: generatorSchema.parse({
      jp: '{0}|は|どこ|ですか',
      en: 'Where is {0}?',
      slots: [
        [
          ['駅[えき]', 'the station'],
          ['学校[がっこう]', 'the school'],
        ],
      ],
    }),
  }
  const extra = newPhrase(tiny)!
  assert.equal(extra.jp, '学校はどこですか')
  assert.equal(newPhrase(tiny, extra.jp), undefined)
  assert.equal(newPhrase({ ...tiny, examples: [asExample(extra)] }), undefined)
  assert.deepEqual(phraseAt(parsed.generator!, 2), {
    jp: '駅でコーヒーを飲みます',
    kana: 'えきでコーヒーをのみます',
    jpReadings: ['えき', 'の'],
    en: 'I drink coffee at the station',
    parts: ['駅', 'で', 'コーヒー', 'を', '飲みます'],
  })
  assert.throws(() => packSchema.parse({ ...pack, format: 'japanese-pack/1' }))
  assert.throws(() => packSchema.parse({ ...pack, items: [{ ...parsed, kind: 'word' }] }))
  for (const invalid of [
    { slots: [] },
    { slots: [...frame.slots, frame.slots[0]] },
    { slots: [[], frame.slots[1]] },
    { slots: [Array(11).fill(['試験[しけん]', 'exam']), frame.slots[1]] },
    { jp: '{0}|{1}|' + Array(11).fill('と').join('|') },
    { jp: '{0}|{1}|' + 'あ'.repeat(96) },
    { en: 'I drink {1} at {0} ' + 'x'.repeat(90) },
    { jp: '{0}|で|何|を|{1}' },
    { jp: '{0}|{0}|{1}' },
    { en: 'I drink {2} at {0}' },
    { jp: '{0}|{1}|[あ]' },
    { en: 'I drink {1}' },
    { jp: '{0}|||{1}' },
    { jp: '{0}|{1}|A' },
    { html: '<b>hi</b>' },
    {
      slots: [
        [
          ['今日[きょう]', 'today'],
          ['京[きょう]', 'capital'],
        ],
        frame.slots[1],
      ],
    },
    {
      slots: [
        [
          ['駅[えき]', 'station'],
          ['学校[がっこう]', 'STATION.'],
        ],
        frame.slots[1],
      ],
    },
    {
      slots: [
        [
          ['{0}', 'x'],
          ['た', 'y'],
        ],
        frame.slots[1],
      ],
    },
  ])
    assert.equal(
      generatorSchema.safeParse({ ...frame, ...invalid }).success,
      false,
      JSON.stringify(invalid),
    )
})
