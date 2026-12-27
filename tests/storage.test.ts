import test from 'node:test'
import assert from 'node:assert/strict'
import 'fake-indexeddb/auto'
import { openDB } from 'idb'
import { starter, library, placement } from '../src/content'
import { addPack, clearProgress, imported, initial, practiced, removePack, storage } from '../src/store'
import { identity, exportData, packSchema, parseData, record, type Pack, type Item } from '../src/model'

const item = placement[3]
const pack = (id: string) =>
  packSchema.parse({
    format: 'japanese-pack/1',
    id,
    title: id,
    version: 1,
    items: [{ ...item, note: id }],
  })
const key = identity(item)
const earlier = pack('z')
const later = pack('a')
const profile = record(record(new Map(), item, 'Reading', 'independent'), item, 'Listening', 'assisted')
const drive = {
  clientId: 'example',
  deviceId: 'device',
  account: 'id',
  progressSynced: '2026-03-01T10:00:00Z',
}

test('one-store migration preserves all summaries, pack precedence, settings, placement and revision', async () => {
  const scope = 'upgrade'
  const name = 'japanese-tutor:' + scope
  const old = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore('local')
    },
  })
  const legacy = {
    mode: 'Silent',
    placementStep: 4,
    revision: 17,
    packs: [earlier, later],
    profile,
    drive,
  }
  await old.put('local', legacy, 'state')
  old.close()
  const db = storage(scope)
  const current = await db.read()
  assert.deepEqual(current, { ...legacy, target: 'N5', showFurigana: true, textToSpeech: true })
  assert.deepEqual(parseData(exportData(current.profile)), profile)
  assert.equal(library(current.packs).find((i) => identity(i) === key)!.note, 'a')
  const migrated = await openDB(name, 2)
  assert.equal(await migrated.get('local', 'state'), undefined)
  assert.equal(await migrated.count('progress'), profile.size)
  assert.equal(await migrated.count('packs'), 2)
  assert.deepEqual(await migrated.get('local', 'order'), ['z', 'a'])
  const after = await db.update(17, (s) => practiced(s, item, 'Reading', 'missed', true))
  assert.equal(after.placementStep, 5)
  assert.equal(after.revision, 18)
  assert.deepEqual(await storage(scope).read(), after)
  migrated.close()
})

test('an aborted migration keeps the original database usable and can be retried', async (t) => {
  const scope = 'rollback-migration'
  const name = 'japanese-tutor:' + scope
  const legacy = { mode: 'Normal', placementStep: 3, packs: [earlier], profile, revision: 5, drive }
  const db = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore('local')
    },
  })
  await db.put('local', legacy, 'state')
  db.close()
  const put = IDBObjectStore.prototype.put
  const failure = t.mock.method(
    IDBObjectStore.prototype,
    'put',
    function (this: IDBObjectStore, value: unknown, id: IDBValidKey) {
      if (this.name === 'progress') throw new Error('Rejected migration')
      return put.call(this, value, id)
    },
  )
  await assert.rejects(storage(scope).read())
  failure.mock.restore()
  const restored = await openDB(name, 1)
  assert.deepEqual([...restored.objectStoreNames], ['local'])
  assert.deepEqual(await restored.get('local', 'state'), legacy)
  restored.close()
  assert.deepEqual(await storage(scope).read(), {
    ...legacy,
    target: 'N5',
    showFurigana: true,
    textToSpeech: true,
  })
})

test('existing version 2 settings get both defaults and save local speech and reading preferences separately', async () => {
  const scope = 'reading-settings'
  const first = storage(scope)
  await first.read()
  const old = await openDB('japanese-tutor:' + scope, 2)
  await old.put('local', { mode: 'Headphones', target: 'N4', drive }, 'settings')
  old.close()
  const db = storage(scope)
  const state = await db.read()
  assert.deepEqual(state, { ...initial(), mode: 'Headphones', target: 'N4', drive })
  const silent = await db.update(0, (s) => ({ ...s, textToSpeech: false }))
  assert.deepEqual(await storage(scope).read(), silent)
  const both = await db.update(silent.revision, (s) => ({ ...s, showFurigana: false }))
  assert.deepEqual(await storage(scope).read(), both)
  const saved = await db.update(both.revision, (s) => imported(s, profile, true))
  assert.equal(saved.textToSpeech, false)
  assert.equal(saved.showFurigana, false)
  assert.deepEqual(saved.drive, drive)
  assert.doesNotMatch(JSON.stringify(exportData(saved.profile)), /textToSpeech|showFurigana/)
})

test('practice writes only changed proficiency rows and session metadata, independent of pack size', async (t) => {
  const db = storage('writes')
  const installed = await db.update(0, (s) => addPack(s, { ...starter, id: 'load-test' }))
  const puts = t.mock.method(IDBObjectStore.prototype, 'put')
  const gets = t.mock.method(IDBObjectStore.prototype, 'get')
  const getAll = t.mock.method(IDBObjectStore.prototype, 'getAll')
  const update = await db.update(installed.revision, (s) =>
    practiced(s, item, 'Reading', 'independent', false),
  )
  assert.equal(update.packs, installed.packs)
  assert.deepEqual(puts.mock.calls.map((c) => (c.this as IDBObjectStore).name).sort(), [
    'local',
    'progress',
    'progress',
    'progress',
  ])
  assert.deepEqual(
    gets.mock.calls.map((c) => c.arguments[0]),
    ['session'],
  )
  assert.equal(getAll.mock.calls.length, 0)
  puts.mock.resetCalls()
  await db.update(update.revision, (s) => ({ ...s, mode: 'Headphones', target: 'N4' }))
  assert.deepEqual(
    puts.mock.calls.map((c) => (c.this as IDBObjectStore).name),
    ['local', 'local'],
  )
})

test('clearing progress preserves content and settings, reinstallation keeps independent proficiency', async () => {
  const db = storage('clear')
  const installed = await db.update(0, (s) => ({
    ...s,
    profile,
    mode: 'Headphones',
    target: 'N4',
    drive,
    placementStep: 5,
    packs: [earlier, later],
  }))
  assert.throws(() => removePack(installed, starter))
  assert.throws(() => removePack(installed, { ...later, version: 2 }))
  const removed = await db.update(installed.revision, (s) => removePack(s, later))
  assert.deepEqual(removed.profile, profile)
  assert.equal(library(removed.packs).find((i) => identity(i) === key)!.note, 'z')
  assert.deepEqual(await storage('clear').read(), removed)
  const again = await db.update(removed.revision, (s) => addPack(s, later))
  assert.deepEqual(again.profile, profile)
  const cleared = await db.update(again.revision, clearProgress)
  assert.deepEqual(cleared, {
    ...again,
    revision: again.revision + 1,
    placementStep: 0,
    profile: new Map(),
  })
  assert.deepEqual(await storage('clear').read(), cleared)
  const restored = await db.update(cleared.revision, (s) =>
    imported(s, parseData(exportData(profile)), true),
  )
  assert.deepEqual(restored.profile, profile)
  const replaced = await db.update(restored.revision, (s) =>
    imported(s, record(new Map(), placement[0], 'Reading', 'independent'), true),
  )
  assert.deepEqual(await storage('clear').read(), replaced)
  assert.ok(!replaced.profile.has(key))
})

test('a stale tab cannot clear, replace or remove data modified elsewhere', async () => {
  const a = storage('two-tabs')
  const b = storage('two-tabs')
  const saved = await a.update(0, (s) => addPack(s, earlier))
  const stale = await b.read()
  const latest = await a.update(saved.revision, (s) => practiced(s, item, 'Listening', 'missed', false))
  await assert.rejects(b.update(stale.revision, clearProgress), /another tab/)
  await assert.rejects(
    b.update(stale.revision, (s) => removePack(s, stale.packs[0])),
    /another tab/,
  )
  assert.deepEqual(await b.read(), latest)
  assert.deepEqual(await a.read(), latest)
})

test('recordings live in a separate store and are replaced and removed with their pack', async () => {
  const clip = 'data:audio/wav;base64,UklGRgAAAABXQVZF'
  const audio: Item = starter.items.find((i) => i.kind === 'word' && i.jp === '歌')!
  const recorded = packSchema.parse({
    format: 'japanese-pack/2',
    id: 'audio',
    title: 'Clip',
    version: 1,
    recordings: { intro: clip },
    items: [{ ...audio, exercises: [{ ...audio.exercises![0], recording: 'intro' }] }],
  })
  const scope = 'audio'
  const db = storage(scope)
  const raw = await openDB('japanese-tutor:' + scope, 2)
  const current = await db.update(0, (s) => addPack(s, recorded))
  assert.deepEqual((await storage(scope).read()).packs, [recorded])
  assert.equal(JSON.stringify(await raw.get('packs', 'audio')).includes('base64'), false)
  assert.deepEqual(await raw.get('recordings', 'audio'), { intro: clip })
  const noClip: Pack = { ...pack('audio'), version: 2 }
  const changed = await db.update(current.revision, (s) => addPack(s, noClip))
  assert.equal(await raw.count('recordings'), 0)
  const third = await db.update(changed.revision, (s) => addPack(s, { ...recorded, version: 3 }))
  assert.equal(await raw.count('recordings'), 1)
  await db.update(third.revision, (s) => removePack(s, third.packs[0]))
  assert.equal(await raw.count('recordings'), 0)
  assert.equal(await raw.count('packs'), 0)
  raw.close()
})

test('an unsuccessful write never publishes a new revision or loses old data', async (t) => {
  const db = storage('rollback')
  const before = await db.update(0, (s) => ({ ...s, profile }))
  await assert.rejects(
    db.update(before.revision, () => {
      throw Error('Rejected update')
    }),
    /Rejected/,
  )
  const put = IDBObjectStore.prototype.put
  t.mock.method(
    IDBObjectStore.prototype,
    'put',
    function (this: IDBObjectStore, value: unknown, id: IDBValidKey) {
      if (this.name === 'packs') throw new Error('Rejected pack write')
      return put.call(this, value, id)
    },
  )
  await assert.rejects(
    db.update(before.revision, (s) => addPack(s, earlier)),
    /Rejected pack write/,
  )
  assert.deepEqual(await storage('rollback').read(), before)
  assert.deepEqual(clearProgress(initial()), initial())
})
