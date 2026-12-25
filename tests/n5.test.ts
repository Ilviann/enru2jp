import test from 'node:test'
import assert from 'node:assert/strict'
import { starter } from '../src/content'
import { accepts, packSchema, readingParts } from '../src/model'
import { kanji, vocabulary } from './n5.reference'

const { items } = starter

test('N5 headwords and their readings work together in typed recall', () => {
  const byForm = new Map<string, typeof items>()
  for (const item of items) {
    if (item.kind === 'construction' || item.kind === 'kana') continue
    const forms = item.kind === 'kanji' ? [item.jp] : [item.jp, item.kana, ...(item.alternatives ?? [])]
    for (const form of new Set(forms)) {
      if (!byForm.has(form)) byForm.set(form, [])
      byForm.get(form)!.push(item)
    }
  }
  assert.equal(new Set(vocabulary).size, 674)
  for (const pair of vocabulary) {
    const [jp, kana = jp] = pair.split('=')
    assert.ok(
      byForm.get(jp)?.some((item) => accepts(item, jp) && accepts(item, kana)),
      pair,
    )
  }
  for (const jp of [
    '良い',
    '平仮名',
    '片仮名',
    '玉子',
    'さくじつ',
    'ゆっくり',
    'じゃあ',
    '父',
    '母',
    '日記',
    '時',
    '伯父さん',
    '誰か',
    'キロメートル',
    'キログラム',
    'コピー',
  ])
    assert.ok(byForm.has(jp), jp)
  assert.ok(items.filter((i) => i.kind === 'word').length >= 900)
  assert.deepEqual(
    items
      .filter((i) => i.kind === 'word' && i.jp === '開く')
      .map((i) => i.kana)
      .sort(),
    ['あく', 'ひらく'],
  )
})

test('kanji cards and kana combinations can be studied separately', () => {
  const characters = items.filter((i) => i.kind === 'kanji')
  const unique = new Set(characters.map((i) => i.jp))
  assert.equal(unique.size, characters.length)
  assert.ok(unique.size >= 180)
  assert.equal(new Set(kanji).size, 84)
  for (const glyph of kanji) assert.ok(unique.has(glyph), glyph)
  for (const i of characters) {
    assert.match(i.jp, /^\p{Script=Han}$/u)
    for (const s of [i, ...i.examples!]) assert.ok(s.example.includes(i.jp), i.jp + ' ' + s.example)
  }
  const sounds = new Set(items.filter((i) => i.kind === 'kana').map((i) => i.jp))
  assert.ok(sounds.size >= 250)
  for (const glyph of [
    ...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんがぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽっゃゅょぁぃぅぇぉ',
    ...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲンガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポッャュョァィゥェォヴー',
    'きゃ',
    'しゅ',
    'ちょ',
    'じゅ',
    'ひゃ',
    'みょ',
    'ピョ',
    'ギュ',
    'シャ',
    'ニュ',
    'ヴァ',
    'チェ',
    'フェ',
    'ティ',
  ])
    assert.ok(sounds.has(glyph), glyph)
})

// Several N5 checklist rows group related forms together. Check the distinct
// lessons so, for example, an indirect object can't stand in for に with a time.
const requiredPatterns = [
  'は · topic',
  'が · subject',
  'N を Vます',
  'に · time',
  'に · destination',
  'に · location',
  'に · recipient',
  'に · frequency',
  'へ · direction',
  'で · place of action',
  'で · means',
  'N と N · list',
  'と · companion',
  'N や N · examples',
  'N か N · alternatives',
  'も · also',
  'N の N · possession',
  'から · starting point',
  'まで · endpoint',
  'か · question',
  'ね · agreement',
  'よ · new information',
  'A は B より',
  'A の方が B より',
  'A と B とどちらが',
  'N の中で A が一番',
  'N です',
  'N だ',
  'N ではありません',
  'N じゃない',
  'N でした',
  'Vます · polite nonpast',
  'Vません · polite negative',
  'Vました · polite past',
  'Vませんでした · polite past negative',
  'Vない · plain negative',
  'Vた · plain past',
  'Vましょう',
  'Vましょうか',
  'Vませんか',
  'Vたい',
  'N がほしい',
  'N をください',
  'Vてください',
  'Vないでください',
  'Vてもいい',
  'Vてはいけない',
  'Vなければならない',
  'Vなくてはいけない',
  'Vなくてもいい',
  'Vている · in progress',
  'Vて V · sequence',
  'Vてから',
  'Vたり Vたりする',
  'Vたことがある',
  'Vる前に',
  'Vた後で',
  'Vながら',
  'Vに行く · purpose',
  'N が好き',
  'N が嫌い',
  'N が上手',
  'N が下手',
  '場所 に N があります',
  '場所 に N がいます',
  'から · reason',
  'が · contrast',
  '〜でしょう · probability',
  '〜くなる',
  '〜になる',
  'N にする · choose',
  'まだ〜ていません',
  'もう〜た · already',
  'あまり〜ない',
  '全然〜ない',
  'だけ · only',
  'くらい・ぐらい · amount',
  'ごろ · approximate time',
  '何も〜ない',
  '誰も・どこにも〜ない',
  '何か・誰か・どこか',
  'これ・それ・あれ・どれ',
  'この・その・あの・どの',
  'ここ・そこ・あそこ・どこ',
  '〜くない',
  '〜かった',
  '〜くなかった',
  'な-adjective + N',
  '〜くて · joining adjectives',
  '〜で · joining descriptions',
  '〜という N · called',
]

test('N5 grammar patterns have complete buildable examples', () => {
  const constructions = items.filter((i) => i.kind === 'construction')
  const patterns = new Set(constructions.map((i) => i.pattern))
  for (const label of requiredPatterns) assert.ok(patterns.has(label), label)
  assert.ok(patterns.size >= 157)
  for (const item of constructions) {
    assert.ok(item.pattern)
    assert.equal(item.parts?.join(''), item.jp)
    assert.ok(item.en.split(/\s+/u).length >= 2)
    assert.notEqual(item.jp, item.example.replace(/[。？！]/gu, ''))
  }
})

test('the exported starter round-trips with accurate readings for multiword prompts', () => {
  const file = JSON.stringify(starter, null, 2)
  assert.ok(Buffer.byteLength(file) < 20 * 1024 * 1024)
  const saved = packSchema.parse(JSON.parse(file))
  assert.deepEqual(JSON.parse(JSON.stringify(saved)), JSON.parse(file))
  for (const item of saved.items) {
    const readings = item.jp.match(/\p{Script=Han}+/gu)
    if (readings?.length && readings.length > 1)
      assert.equal(item.jpReadings?.length, readings.length, item.jp)
    if (item.jp !== item.kana)
      assert.equal(
        readingParts(item)
          .map((p) => p.reading ?? p.text)
          .join(''),
        item.kana,
        item.jp,
      )
    for (const e of [item, ...(item.examples ?? []), ...(item.dialogue ? [item.dialogue] : [])]) {
      assert.doesNotMatch(e.example, /[~@|\[\]]|undefined/u)
      assert.doesNotMatch(e.translation, /[~@|\[\]]|undefined/u)
      if (/\p{Script=Han}/u.test(e.example)) assert.ok(e.readings?.length, e.example)
    }
  }
  const prompt = items.find((i) => i.jp === 'どんな映画が好きですか')!
  assert.deepEqual(
    readingParts(prompt).filter((p) => p.reading),
    [
      { text: '映画', reading: 'えいが' },
      { text: '好', reading: 'す' },
    ],
  )
  const legacy = { ...prompt, jpReadings: undefined }
  assert.deepEqual(readingParts(legacy), [{ text: prompt.jp, reading: prompt.kana }])
  for (const jpReadings of [['えいが'], ['えいが', 'すし'], ['movie', 'like']])
    assert.throws(() => packSchema.parse({ ...starter, items: [{ ...prompt, jpReadings }] }))
})
