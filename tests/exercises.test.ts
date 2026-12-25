import test from 'node:test'
import assert from 'node:assert/strict'
import { starter, answers, library } from '../src/content'
import { choiceKey, choose, exportData, packSchema, record, type Item } from '../src/model'
import { assembly, englishParts } from '../src/assembly'

const base = starter.items.find((i) => i.jp === '駅')!
const parse = (item: Item) => packSchema.parse({ ...starter, items: [item] }).items[0]

test('a short quiz list still gets six distinct answers, respecting pack choices', () => {
  const wrong = ['Airport', 'Bus station', 'Subway', 'Ferry terminal', 'Train stop']
  for (const size of [2, 3, 4, 5]) {
    const question = parse({ ...base, choices: wrong.slice(0, size) })
    const options = answers(question, [question])
    assert.equal(options.length, 6)
    assert.equal(new Set(options.map(choiceKey)).size, 6)
    assert.ok([question.en, ...question.choices!].every((s) => options.includes(s)))
  }
  assert.throws(() => parse({ ...base, choices: [...wrong, 'Bridge'] }))
  assert.throws(() => parse({ ...base, choices: ['Station', 'House'] }))
  const homophones = [
    { ...base, jp: 'えき', en: 'Same sound' },
    { ...base, kana: 'えぎ', en: 'Same writing' },
  ]
  const choices = answers(base, homophones)
  assert.ok(!choices.some((o) => o.startsWith('Same')))
  assert.equal(choices.length, 6)
})

test('dialogues have a single keyed reply and survive pack import without leaking into progress', () => {
  const scenes = starter.items.filter((i) => i.dialogue)
  assert.ok(scenes.filter((i) => i.dialogue!.continuation).length >= 8)
  assert.ok(scenes.filter((i) => !i.dialogue!.continuation).length >= 32)
  for (const item of scenes) {
    const dialogue = item.dialogue!
    assert.equal(new Set([item.jp, ...dialogue.choices].map(choiceKey)).size, 6)
    assert.ok(dialogue.choices.every((c) => /[ぁ-んァ-ヺ一-龯]/u.test(c)))
    assert.equal(dialogue.readings?.length, dialogue.example.match(/\p{Script=Han}+/gu)?.length ?? 0)
    const activity = choose([item], new Map(), 'Silent', false, [])
    assert.ok(activity.item.dialogue)
    assert.equal(activity.skill, 'Reading')
    const data = exportData(record(new Map(), item, activity.skill, 'independent'))
    assert.doesNotMatch(JSON.stringify(data), /dialogue|situation|choices|example/)
  }
  const reply = scenes[0]
  const line = reply.dialogue!
  assert.deepEqual(parse(reply).dialogue, line)
  for (const choices of [
    line.choices.slice(1),
    [reply.jp, ...line.choices.slice(1)],
    [reply.kana, ...line.choices.slice(1)],
    Array(5).fill('はい'),
  ]) {
    assert.throws(() => parse({ ...reply, dialogue: { ...line, choices } }))
  }
})

test('both assembly directions have a full bank of distinct decoys and preserve repeats', () => {
  const pool = library([])
  for (const item of pool.filter((i) => i.parts)) {
    for (const direction of ['en', 'ja'] as const) {
      const { solution, tiles, lang } = assembly(item, pool, direction)
      assert.equal(lang, direction, item.jp)
      assert.ok(solution.length >= 2)
      if (direction === 'ja') assert.equal(solution.join(''), item.jp)
      else assert.deepEqual(solution, englishParts(item))
      const remaining = [...tiles]
      for (const token of solution) {
        const index = remaining.indexOf(token)
        assert.notEqual(index, -1)
        remaining.splice(index, 1)
      }
      assert.ok(remaining.length >= solution.length, item.jp)
      const wrong = new Set(remaining.map(choiceKey))
      assert.equal(wrong.size, remaining.length, item.jp)
      assert.ok(
        solution.every((t) => !wrong.has(choiceKey(t))),
        item.jp,
      )
      assert.ok(
        remaining.every((t) => (lang === 'ja' ? /[ぁ-んァ-ヺ一-龯]/u.test(t) : /[a-z]/i.test(t))),
        item.jp,
      )
    }
  }
})

test('imported assemblies work with repeated words, a single English word or a tiny pool', () => {
  const repeat = parse({
    ...base,
    jp: 'はいはい',
    kana: 'はいはい',
    parts: ['はい', 'はい'],
    en: 'Yes, yes!',
  })
  const one = parse({ ...repeat, en: 'Sure!' })
  assert.equal(assembly(one, [one], 'en').lang, 'ja')
  assert.deepEqual(englishParts(repeat), ['Yes', 'yes'])
  for (const lang of ['en', 'ja'] as const) {
    const a = assembly(repeat, [], lang)
    assert.equal(a.tiles.length, 4)
  }
  const long = parse({
    ...base,
    jp: 'あ'.repeat(12),
    kana: 'あ'.repeat(12),
    parts: Array(12).fill('あ'),
    en: 'I am sure that there is a good place for you and me to go.',
  })
  assert.equal(assembly(long, [], 'ja').tiles.length, 24)
  assert.ok(englishParts(long).length <= 12)
  assert.equal(englishParts(long).join(' '), long.en.slice(0, -1))
  assert.equal(assembly(long, [], 'en').tiles.length, englishParts(long).length * 2)
})

test('choice filling keeps older packs and avoids alternative correct answers', () => {
  const imported = parse({ ...base, choices: ['Station.', 'Cafe', 'cafe!'] })
  const choices = answers(imported, [
    { ...base, jp: 'エキ', kana: 'エキ', en: 'Same sound' },
    { ...base, jp: 'こう', kana: 'こう', en: 'Train stop or station' },
  ])
  assert.equal(new Set(choices.map(choiceKey)).size, 6)
  assert.ok(choices.includes('Station') && choices.includes('Cafe'))
  assert.ok(
    !choices.some((s) => ['Same sound', 'Train stop or station', 'Station.', 'cafe!'].includes(s)),
  )
  const question = starter.items.find((i) => i.jp === '駅はどこですか')!
  const other = parse({ ...base, jp: 'をが', kana: 'をが', parts: ['を', 'が'], en: 'a an' })
  assert.ok(assembly(question, [other], 'ja').tiles.every((t) => !other.parts!.includes(t)))
  assert.ok(assembly(question, [other], 'en').tiles.every((t) => !englishParts(other).includes(t)))
})

test('punctuation, register and close synonyms do not give away two valid choices', () => {
  const word = (jp: string) => starter.items.find((i) => i.jp === jp && i.kind === 'word')!
  for (const [a, b] of [
    ['テスト', '試験'],
    ['すぐ', 'すぐに'],
    ['先生', '教師'],
    ['あげる', 'くれる'],
    ['厚い', '太い'],
  ]) {
    const first = word(a)
    const second = word(b)
    assert.ok(!answers(first, [second]).includes(second.en))
    assert.ok(!answers(second, [first]).includes(first.en))
  }
  const variant = { ...base, jp: 'えき。', kana: 'えき。', en: 'Train station' }
  assert.ok(!answers(base, [variant]).includes(variant.en))
  assert.equal(choiceKey("I'll walk."), choiceKey('I’ll walk！'))
  const question = starter.items.find((i) => i.jp === 'お名前は何ですか')!
  const formal = parse({
    ...base,
    jp: '名前のですか',
    kana: 'なまえのですか',
    parts: ['名前', 'のですか'],
  })
  const tiles = assembly(question, [formal], 'ja').tiles
  assert.ok(!tiles.includes('名前') && !tiles.includes('のですか'))
})
