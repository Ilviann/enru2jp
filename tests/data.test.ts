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
  assert.equal(starter.items.length, 150)
  assert.equal(placement.length, 6)
  assert.equal(placement.every(Boolean), true)
  for (const entry of starter.items) {
    const choices = answers(entry, starter.items)
    assert.equal(new Set(choices).size, 4)
    assert.ok(choices.includes(entry.en))
    if (entry.parts) assert.equal(entry.parts.join(''), entry.jp)
    assert.ok(accepts(entry, entry.jp))
    assert.ok(accepts(entry, entry.kana))
  }
  assert.ok(accepts(station, 'エキ'))
  assert.ok(!accepts(station, 'いき'))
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
  const changed = addPack(s, { ...pack, version: 2, items: [{ ...station, note: 'Updated example' }] })
  assert.equal(changed.packs.length, 1)
  assert.equal(library(changed.packs).find((i) => i.jp === '駅')!.note, 'Updated example')
  assert.deepEqual(changed.profile, reading)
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
