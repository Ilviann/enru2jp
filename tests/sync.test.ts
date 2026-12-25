import test from 'node:test'
import assert from 'node:assert/strict'
import { starter, placement } from '../src/content'
import type { Drive, DriveFile } from '../src/drive'
import { exportData, identity, record, type Pack } from '../src/model'
import { initial } from '../src/store'
import { preparePacks, syncPacks, syncProgress } from '../src/sync'

function memoryDrive() {
  const files: DriveFile[] = []
  const data = new Map<string, unknown>()
  const drive: Drive = {
    async list(prefix) {
      return structuredClone(files.filter((file) => file.name.startsWith(prefix)))
    },
    async read(file) {
      return structuredClone(data.get(file.id))
    },
    async write(name, value, existing) {
      const id = existing?.id ?? String(files.length)
      const file = { id, name, size: '100', version: String(Number(existing?.version ?? 0) + 1) }
      files[Number(id)] = file
      data.set(id, structuredClone(value))
    },
  }
  return { drive, data, files }
}

test('progress sync merges individual skills, preserves local ties and avoids repeated writes', async () => {
  const { drive, data, files } = memoryDrive()
  const item = placement[0]
  const earlier = new Date('2026-03-01T10:00:00Z')
  const later = new Date('2026-03-02T10:00:00Z')
  const a = initial(),
    b = initial()
  await syncProgress(drive, a, 'a')
  assert.equal(files.length, 0)
  a.profile = record(a.profile, item, 'Reading', 'missed', earlier)
  a.profile = record(a.profile, item, 'Reading', 'assisted', earlier)
  a.profile = record(a.profile, item, 'Speaking', 'independent', earlier)
  b.profile = record(b.profile, item, 'Reading', 'independent', later)
  b.profile = record(b.profile, item, 'Listening', 'missed', later)
  a.placementStep = 2
  await syncProgress(drive, a, 'a')
  const combined = await syncProgress(drive, b, 'b')
  const skills = combined.profile.get(identity(item))!.skills
  assert.equal(skills.Reading?.attempts, 1)
  assert.equal(skills.Reading?.independent, 1)
  assert.equal(skills.Speaking?.independent, 1)
  assert.equal(skills.Listening?.attempts, 1)
  const back = await syncProgress(drive, a, 'a')
  assert.deepEqual(back.profile, combined.profile)
  assert.equal(back.placementStep, 2)
  const versions = structuredClone(files)
  await syncProgress(drive, { ...a, ...back }, 'a')
  assert.deepEqual(files, versions)
  const c = await syncProgress(drive, initial(), 'c')
  assert.equal(c.placementStep, placement.length)
  const tie = record(new Map(), item, 'Reading', 'missed', later)
  const tied = await syncProgress(drive, { ...initial(), profile: tie }, 'd')
  assert.equal(tied.profile.get(identity(item))!.skills.Reading?.independent, 0)
  assert.doesNotMatch(JSON.stringify([...data.values()]), /packs|mode|placementStep|clientId|deviceId/)
})

const pack = (id: string, version: number, title = id): Pack => ({
  ...starter,
  id,
  version,
  title,
  items: [placement[0]],
})

test('reading local progress in database key order does not trigger redundant Drive or local writes', async () => {
  const { drive, files } = memoryDrive()
  const state = initial()
  state.profile = record(state.profile, placement[3], 'Reading', 'independent')
  state.profile = record(state.profile, placement[2], 'Listening', 'assisted')
  await syncProgress(drive, state, 'original')
  const before = structuredClone(files)
  const reloaded = new Map([...state.profile].reverse())
  const result = await syncProgress(drive, { ...state, profile: reloaded }, 'original')
  assert.deepEqual(files, before)
  assert.equal(result.profile, reloaded)
})

test('independent pack sync preserves unique packs, picks newest versions and skips foundations', async () => {
  const { drive, data } = memoryDrive()
  const local = [pack('a', 1), pack('b', 2), pack('c', 1)]
  const remote = [pack('a', 2), pack('b', 1), pack('d.v2', 1)]
  await syncPacks(drive, remote, await preparePacks(drive, remote))
  await drive.write('japanese-tutor-pack-foundations.v999.json', pack('foundations', 999))
  await drive.write('japanese-tutor-progress-stub.json', exportData(new Map()))
  const result = await syncPacks(drive, local, await preparePacks(drive, local))
  assert.equal(result.uploaded, 2)
  assert.equal(result.received, 2)
  assert.deepEqual(result.packs.map((p) => p.id + p.version).sort(), ['a2', 'b2', 'c1', 'd.v21'])
  const back = await syncPacks(drive, remote, await preparePacks(drive, remote))
  assert.equal(back.received, 2)
  assert.equal(back.uploaded, 0)
  assert.equal(data.size, 7)
})

test('equal versions require a choice on each differing device without bumping the version', async () => {
  const { drive, data } = memoryDrive()
  const local = [pack('a', 1, 'Local')]
  await drive.write('japanese-tutor-pack-a.v1.json', pack('a', 1, 'Drive'))
  const plan = await preparePacks(drive, local)
  assert.equal(plan.conflicts.length, 1)
  await assert.rejects(syncPacks(drive, local, plan), /Choose/)
  const chooseDrive = new Map([['a', plan.conflicts[0].options[1].pack]])
  const result = await syncPacks(drive, local, plan, chooseDrive)
  assert.deepEqual(result.packs, [pack('a', 1, 'Drive')])
  assert.equal(result.uploaded, 0)
  const chooseLocal = new Map([['a', local[0]]])
  const update = await syncPacks(drive, local, plan, chooseLocal)
  assert.equal(update.uploaded, 1)
  assert.deepEqual(data.get('0'), local[0])
  assert.equal((await preparePacks(drive, local)).conflicts.length, 0)
  assert.equal((await preparePacks(drive, result.packs)).conflicts.length, 1)
  await assert.rejects(syncPacks(drive, local, plan, chooseDrive), /Files changed/)
})

test('malformed Drive data does not replace local files or trigger uploads', async () => {
  const { drive, files } = memoryDrive()
  await drive.write('japanese-tutor-progress-bad.json', {})
  await drive.write('japanese-tutor-pack-abc.v2.json', pack('different', 2))
  const state = initial()
  state.profile = record(state.profile, placement[0], 'Reading', 'independent')
  const before = structuredClone(state)
  await assert.rejects(syncProgress(drive, state, 'a'), /Invalid progress/)
  await assert.rejects(preparePacks(drive, [pack('abc', 1)]), /Invalid pack/)
  assert.deepEqual(before, state)
  assert.equal(files.length, 2)
})
