import test from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../src/content'
import { assembly, matchesAssembly } from '../src/assembly'
import { asExample, combinations, generatorSchema, newPhrase, phraseAt, vary } from '../src/generation'
import { choiceKey, exportData, identity, packSchema, readingParts, type Item } from '../src/model'
import { initial, practiced } from '../src/store'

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
