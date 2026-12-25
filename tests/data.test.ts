import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { starter, placement, library, answers } from '../src/content'
import { addPack, imported, initial, practiced, storage } from '../src/store'
import {
  accepts,
  allowed,
  choose,
  due,
  examplePools,
  exportData,
  identity,
  merge,
  modes,
  packSchema,
  parseData,
  personal,
  record,
  report,
  skills,
  totals,
  type Profile,
} from '../src/model'

const item = (jp: string) => starter.items.find((a) => a.jp === jp)!
const station = item('駅')
const first = new Date('2026-03-01T10:00:00Z')
const second = new Date('2026-03-02T10:00:00Z')
const reading = record(new Map(), station, 'Reading', 'independent', first)
const listening = record(new Map(), station, 'Listening', 'assisted', second)
test('starter content and placement have unambiguous options', () => {
  assert.equal(starter.version, 4)
  assert.equal(placement.length, 6)
  assert.equal(placement.every(Boolean), true)
  for (const entry of starter.items) {
    const choices = answers(entry, starter.items)
    assert.equal(new Set(choices).size, 6)
    assert.ok(choices.includes(entry.en))
    if (entry.parts) assert.equal(entry.parts.join(''), entry.jp)
    assert.ok(accepts(entry, entry.jp))
    assert.ok(accepts(entry, entry.kana))
  }
  assert.ok(accepts(station, 'エキ'))
  assert.ok(!accepts(station, 'いき'))
})
test('every starter word and kanji has varied, annotated examples with reachable prerequisites', () => {
  let fluent: Profile = new Map()
  for (const entry of starter.items) {
    fluent = record(record(fluent, entry, 'Reading', 'independent'), entry, 'Reading', 'independent')
  }
  for (const entry of starter.items.filter((i) => i.kind === 'word' || i.kind === 'kanji')) {
    const beginner = examplePools(entry, new Map())
    assert.ok(beginner.regular.length >= 2, entry.jp)
    assert.equal(beginner.advanced.length, 0)
    const { regular, advanced } = examplePools(entry, fluent)
    assert.ok(advanced.length > 0, entry.jp)
    assert.equal(regular.length + advanced.length, entry.examples!.length)
    for (const e of [...regular, ...advanced]) {
      if (/\p{Script=Han}/u.test(e.example)) assert.ok(e.readings?.length, e.example)
      assert.ok(!e.requires?.some((r) => 'jp' in r && identity(r) === identity(entry)), e.example)
    }
  }
})
test('harder examples require all words and patterns, including after a progress transfer', () => {
  const exit = item('出口')
  const once = record(new Map(), exit, 'Reading', 'independent')
  const twice = record(once, exit, 'Reading', 'independent')
  const grammar = (p: Profile) =>
    record(
      record(p, item('駅はどこですか'), 'Grammar', 'independent'),
      item('宝箱はどこですか'),
      'Grammar',
      'independent',
    )
  const harder = (p: Profile) => examplePools(station, p).advanced.map((e) => e.example)
  assert.deepEqual(harder(twice), [])
  assert.deepEqual(harder(grammar(once)), [])
  const heard = record(record(once, exit, 'Listening', 'independent'), exit, 'Listening', 'independent')
  assert.deepEqual(harder(grammar(heard)), [])
  for (const other of [
    { ...exit, kana: 'いでぐち' },
    { ...exit, kind: 'kanji' as const },
  ]) {
    const familiar = record(
      record(once, other, 'Reading', 'independent'),
      other,
      'Reading',
      'independent',
    )
    assert.deepEqual(harder(grammar(familiar)), [])
  }
  const known = parseData(exportData(grammar(twice)))
  assert.deepEqual(harder(known), ['駅の出口はどこですか。'])
  assert.deepEqual(harder(record(known, exit, 'Reading', 'missed')), [])
  assert.doesNotMatch(JSON.stringify(exportData(known)), /examples|requires|translation/)
})
test('packs accept single examples and validate extra sentences and their requirements', () => {
  const parse = (examples: unknown) =>
    packSchema.parse({ ...starter, items: [{ ...station, examples }] }).items[0]
  assert.deepEqual(examplePools(parse(undefined), reading), { regular: [], advanced: [] })
  const extra = {
    example: '次の駅です。',
    translation: 'It’s the next station.',
    readings: ['つぎ', 'えき'],
  }
  assert.deepEqual(parse([extra]).examples, [extra])
  for (const invalid of [
    { ...extra, translation: '' },
    { ...extra, readings: ['つぎ'] },
    { ...extra, requires: [] },
    { ...extra, requires: [{ kind: 'word', jp: '鍵' }] },
    { ...extra, requires: [{ pattern: 'A は B です', pack: 'bad' }] },
    { ...extra, required: ['駅'] },
    { example: station.example, translation: station.translation },
  ])
    assert.throws(() => parse([invalid]))
  assert.throws(() => parse([extra, extra]))
})
test('independent skills, no lesson references, portable round trip', () => {
  const combined = record(reading, station, 'Listening', 'missed', second)
  const data = exportData(combined)
  const saved = JSON.stringify(data)
  assert.doesNotMatch(saved, /lesson|placement|exercise|packId|foundations/i)
  assert.deepEqual(parseData(JSON.parse(saved)), combined)
  const s = combined.get(identity(station))!.skills
  assert.equal(s.Reading!.independent, 1)
  assert.equal(s.Listening!.independent, 0)
  assert.equal(s.Speaking, undefined)
  assert.match(report(combined), /Station/)
  assert.doesNotMatch(report(combined), /prompt|lesson|should|pack|recommend/i)
  assert.throws(() => parseData({ ...data, elements: [...data.elements, ...data.elements] }))
  assert.throws(() => parseData({ ...data, lesson: 'x' }))
  assert.throws(() =>
    parseData({
      ...data,
      elements: [{ ...data.elements[0], skills: { Reading: { ...s.Reading, assisted: 12 } } }],
    }),
  )
})
test('grammar is shared across contexts without duplicating overall totals', () => {
  const p = record(
    record(new Map(), item('駅はどこですか'), 'Grammar', 'independent'),
    item('宝箱はどこですか'),
    'Grammar',
    'assisted',
  )
  const syntax = [...p.values()].find((s) => s.kind === 'syntax')!
  assert.equal(syntax.skills.Grammar?.attempts, 2)
  assert.equal(totals(personal(p), 'Grammar').attempts, 2)
  assert.match(report(p), /N はどこですか/)
})
test('merge keeps the newest complete summary per skill and is idempotent', () => {
  const update = record(listening, station, 'Reading', 'missed', second)
  const a = record(reading, item('木'), 'Reading', 'independent', first)
  const merged = merge(a, update)
  assert.deepEqual(merge(merged, update), merged)
  assert.deepEqual(merge(update, a), merged)
  assert.equal(merged.get(identity(station))!.skills.Reading!.attempts, 1)
  assert.equal(merged.get(identity(station))!.skills.Reading!.independent, 0)
  assert.equal(personal(merged).length, 2)
  assert.deepEqual(imported({ ...initial(), profile: merged }, reading, true).profile, reading)
})
test('modes and device capability gate the eligible skills', () => {
  assert.equal(allowed('Silent', true, 'Listening'), false)
  assert.equal(allowed('Headphones', true, 'Speaking'), false)
  assert.equal(allowed('Headphones', true, 'Listening'), true)
  assert.equal(allowed('Normal', false, 'Listening'), false)
  assert.equal(allowed('Normal', false, 'Speaking'), true)
  for (const mode of modes) {
    let profile: Profile = new Map()
    const seen = new Set()
    let recent: string[] = []
    for (let n = 0; n < 100; n++) {
      const a = choose(starter.items, profile, mode, true, recent, first.getTime() + n * 60000)
      assert.ok(allowed(mode, true, a.skill))
      recent = [identity(a.item), ...recent].slice(0, 3)
      seen.add(a.skill)
      profile = record(
        profile,
        a.item,
        a.skill,
        n % 9 === 1 ? 'missed' : 'independent',
        new Date(first.getTime() + n * 60000),
      )
    }
    for (const skill of skills.filter((s) => allowed(mode, true, s)))
      assert.ok(seen.has(skill), mode + ' should cover ' + skill)
  }
})
test('new material and spaced review respond to placement results', () => {
  const poor = record(new Map(), station, 'Reading', 'missed', first)
  assert.equal(choose(starter.items, poor, 'Silent', false, [], first.getTime()).item.jp, '駅')
  assert.equal(choose(starter.items, new Map(), 'Silent', false, []).teach, true)
  const r = reading.get(identity(station))!.skills.Reading!
  assert.equal(due(r, first.getTime() + 60000), false)
  assert.equal(due(r, second.getTime()), true)
})
test('pack validation, update and independent progress', () => {
  const pack = packSchema.parse({ ...starter, title: 'Travel', id: 'travel', items: [station] })
  const s = addPack({ ...initial(), profile: reading }, pack)
  assert.throws(() => addPack(s, pack))
  assert.throws(() => packSchema.parse({ ...pack, items: [{ ...station, parts: ['a', 'b'] }] }))
  const changed = addPack(s, {
    ...pack,
    version: pack.version + 1,
    items: [{ ...station, note: 'Updated example' }],
  })
  assert.equal(changed.packs.length, 1)
  const stations = library(changed.packs).filter((i) => i.jp === '駅')
  assert.equal(stations.length, 2)
  assert.equal(stations.find((i) => i.kind === 'word')!.note, 'Updated example')
  assert.equal(stations.find((i) => i.kind === 'kanji')!.sourcePack, starter.id)
  assert.deepEqual(changed.profile, reading)
})
test('ordinary study introduces each pack before finishing the starter, across reloads and modes', () => {
  const pack = (id: string, words: string[]) =>
    packSchema.parse({
      ...starter,
      id,
      items: words.map((jp) => ({ ...station, jp, kana: jp })),
    })
  const packs = [pack('directions', ['ここ', 'そこ']), pack('objects', ['これ', 'それ'])]
  for (const mode of modes) {
    let profile: Profile = new Map()
    for (const entry of placement) profile = record(profile, entry, 'Reading', 'independent', first)
    const introduced: string[] = []
    for (let n = 1; n <= 24; n++) {
      // Rebuild from a portable export between activities, with no recent session history.
      profile = parseData(exportData(profile))
      const now = new Date(first.getTime() + n * 1000)
      const activity = choose(library(packs), profile, mode, true, [], now.getTime())
      if (!profile.has(identity(activity.item))) introduced.push(activity.item.jp)
      assert.ok(allowed(mode, true, activity.skill))
      profile = record(profile, activity.item, activity.skill, 'independent', now)
      if (introduced.length === 5) break
    }
    assert.deepEqual(introduced, ['ここ', 'これ', '山', 'そこ', 'それ'])
    assert.doesNotMatch(JSON.stringify(exportData(profile)), /sourcePack|directions|objects|foundations/)
    assert.ok(!profile.has(identity(item('あ'))))
  }
})

test('recent skips, pack updates and repeated entries preserve one shared learning record', () => {
  const newItem = { ...station, jp: 'ねこ', kana: 'ねこ', en: 'Cat' }
  const pack = packSchema.parse({
    ...starter,
    id: 'travel',
    items: [newItem, { ...station, note: 'New' }],
  })
  const items = library([pack])
  assert.equal(items.length, starter.items.length + 1)
  assert.equal(choose(items, new Map(), 'Silent', false, [identity(item('山'))]).item.jp, 'ねこ')
  const weak = record(new Map(), station, 'Reading', 'missed', second)
  const again = choose(items, weak, 'Silent', false, [], second.getTime() + 600000)
  assert.equal(again.item.note, 'New')
  assert.equal(again.skill, 'Reading')
  assert.equal(again.teach, true)
  assert.equal(weak.get(identity(again.item))?.skills.Reading?.attempts, 1)
  assert.notEqual(station.note, 'New')
})

test('an imported skill due for review beats a stronger starter skill', () => {
  const cat = { ...station, jp: 'ねこ', kana: 'ねこ', en: 'Cat' }
  const items = library([{ ...starter, id: 'animals', items: [cat] }])
  let profile: Profile = new Map()
  for (const entry of [station, cat]) profile = record(profile, entry, 'Reading', 'independent', first)
  profile = record(profile, station, 'Recall', 'independent', first)
  profile = record(profile, cat, 'Recall', 'missed', first)
  const review = choose(items, profile, 'Silent', false, [], second.getTime())
  assert.equal(review.item.jp, cat.jp)
  assert.equal(review.skill, 'Recall')
  assert.equal(review.teach, undefined)
})

test('IndexedDB saves assessment atomically and detects concurrent edits', async () => {
  const db = storage('test')
  const a = await db.read()
  const b = await db.update(a.revision, (s) =>
    practiced(s, placement[0], 'Reading', 'independent', true),
  )
  assert.equal(b.placementStep, 1)
  await assert.rejects(
    db.update(a.revision, (s) => s),
    /another tab/,
  )
  assert.deepEqual(await storage('test').read(), b)
})
