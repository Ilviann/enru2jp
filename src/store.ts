import { openDB, unwrap, type IDBPTransaction } from 'idb'
import {
  type Profile,
  type Pack,
  type Mode,
  type Level,
  type Result,
  type Item,
  type Skill,
  record,
  merge,
  modes,
  identity,
} from './model'
import { starter, placement } from './content'
import type { DriveSettings } from './drive'

export type State = {
  profile: Profile
  packs: Pack[]
  mode: Mode
  showFurigana: boolean
  textToSpeech: boolean
  target: Level
  placementStep: number
  revision: number
  drive?: DriveSettings
}
export const initial = (): State => ({
  profile: new Map(),
  packs: [],
  mode: modes[0],
  showFurigana: true,
  textToSpeech: true,
  target: 'N5',
  placementStep: 0,
  revision: 0,
})
const stores = ['local', 'packs', 'progress', 'recordings'] as const
type Write = IDBPTransaction<unknown, readonly string[], 'readwrite' | 'versionchange'>

// State changes are immutable. Practice replaces only the handful of summaries it
// touches. Pack order is significant even when two editions have the same title.
function writeChanges(transaction: Write, next: State, previous?: State) {
  // Enqueue native requests in one batch. The transaction reports their result,
  // including when a later synchronous error aborts already queued requests.
  const tx = unwrap(transaction)
  const local = tx.objectStore('local')
  local.put({ revision: next.revision, placementStep: next.placementStep }, 'session')
  if (
    !previous ||
    next.mode !== previous.mode ||
    next.showFurigana !== previous.showFurigana ||
    next.textToSpeech !== previous.textToSpeech ||
    next.target !== previous.target ||
    next.drive !== previous.drive
  )
    local.put(
      {
        mode: next.mode,
        target: next.target,
        showFurigana: next.showFurigana,
        textToSpeech: next.textToSpeech,
        ...(next.drive && { drive: next.drive }),
      },
      'settings',
    )
  if (previous?.packs !== next.packs) {
    const packs = tx.objectStore('packs')
    const recordings = tx.objectStore('recordings')
    const old = new Map(previous?.packs.map((p) => [p.id, p]))
    local.put(
      next.packs.map((p) => p.id),
      'order',
    )
    for (const pack of next.packs) {
      const before = old.get(pack.id)
      old.delete(pack.id)
      if (before === pack) continue
      if (pack.format === 'japanese-pack/2' && pack.recordings) {
        const { recordings: clips, ...content } = pack
        packs.put(content, pack.id)
        recordings.put(clips, pack.id)
      } else {
        packs.put(pack, pack.id)
        if (before?.format === 'japanese-pack/2' && before.recordings) recordings.delete(pack.id)
      }
    }
    for (const id of old.keys()) {
      packs.delete(id)
      recordings.delete(id)
    }
  }
  if (next.profile !== previous?.profile) {
    const progress = tx.objectStore('progress')
    if (previous?.profile.size && !next.profile.size) {
      progress.clear()
      return
    }
    for (const [key, value] of next.profile)
      if (previous?.profile.get(key) !== value) progress.put(value, key)
    if (previous)
      for (const key of previous.profile.keys()) if (!next.profile.has(key)) progress.delete(key)
  }
}

export function storage(scope: string, blocked?: () => void) {
  let cached: State | undefined
  const db = openDB('japanese-tutor:' + scope, 2, {
    blocked,
    blocking() {
      void db.then((connection) => connection.close())
    },
    upgrade(db, oldVersion, _newVersion, tx) {
      // openDB already rejects the open request on upgrade failure. Observe
      // idb's separate transaction promise as well, even on a manual abort.
      void tx.done.catch(() => {})
      if (!oldVersion) db.createObjectStore('local')
      for (const name of stores.slice(1)) db.createObjectStore(name)
      if (oldVersion === 1) {
        // Deleting the old snapshot and copying its data share one upgrade
        // transaction. A quota or write failure rolls the entire upgrade back.
        const local = tx.objectStore('local')
        void local
          .get('state')
          .then(async (legacy) => {
            if (!legacy) return
            writeChanges(tx, { ...initial(), ...legacy })
            await local.delete('state')
          })
          .catch(() => {
            try {
              tx.abort()
            } catch {
              /* IndexedDB already aborted a failed request. */
            }
          })
      }
    },
  })

  async function read(): Promise<State> {
    const tx = (await db).transaction(stores)
    // A failed request can reject before the final await of tx.done.
    void tx.done.catch(() => {})
    const local = tx.objectStore('local')
    const session = await local.get('session')
    if (cached && cached.revision === (session?.revision ?? 0)) {
      await tx.done
      return cached
    }
    const [settings, order, packs, summaries, recordings] = await Promise.all([
      local.get('settings'),
      local.get('order'),
      tx.objectStore('packs').getAll(),
      tx.objectStore('progress').getAll(),
      tx.objectStore('recordings').getAllKeys(),
    ])
    const byId = new Map<string, Pack>(packs.map((pack) => [pack.id, pack]))
    await Promise.all(
      recordings.map(async (id) => {
        const pack = byId.get(String(id))
        if (pack?.format === 'japanese-pack/2')
          pack.recordings = await tx.objectStore('recordings').get(id)
      }),
    )
    await tx.done
    const result: State = {
      ...initial(),
      ...settings,
      ...session,
      packs: (order ?? []).map((id: string) => {
        const pack = byId.get(id)
        if (!pack) throw Error('Incomplete library.')
        return pack
      }),
      profile: new Map(summaries.map((s) => [identity(s), s])),
    }
    cached = result
    return result
  }

  async function update(revision: number, change: (current: State) => State): Promise<State> {
    const current = cached ?? (await read())
    const stale = () => Error('Progress changed in another tab. Reload this tab to continue.')
    if (current.revision !== revision) throw stale()
    const next = { ...change(current), revision: revision + 1 }
    const tx = (await db).transaction(stores, 'readwrite')
    try {
      const session = await tx.objectStore('local').get('session')
      if ((session?.revision ?? 0) !== revision) throw stale()
      writeChanges(tx, next, current)
      await tx.done
    } catch (error) {
      try {
        tx.abort()
      } catch {
        /* Already aborted. */
      }
      await tx.done.catch(() => {})
      throw error
    }
    cached = next
    return next
  }
  return { read, update }
}

export function addPack(s: State, pack: Pack) {
  const current = [starter, ...s.packs].find((p) => p.id === pack.id)
  if (current && pack.version <= current.version)
    throw Error('This pack is already installed or a newer version is available here.')
  if (pack.id === starter.id)
    throw Error(
      'The bundled starter pack updates with the app. Use a separate ID for an additional pack.',
    )
  return { ...s, packs: [...s.packs.filter((p) => p.id !== pack.id), pack] }
}
export function removePack(s: State, pack: Pack): State {
  if (pack.id === starter.id) throw Error('The built-in pack stays with the app.')
  if (!s.packs.includes(pack)) throw Error('The selected pack has changed. Check the library again.')
  return { ...s, packs: s.packs.filter((p) => p !== pack) }
}
export function clearProgress(s: State): State {
  return { ...s, profile: new Map(), placementStep: 0 }
}
export function imported(s: State, profile: Profile, replace: boolean) {
  return {
    ...s,
    profile: replace ? profile : merge(s.profile, profile),
    placementStep: placement.length,
  }
}
export function practiced(s: State, item: Item, skill: Skill, result: Result, assessing: boolean) {
  return {
    ...s,
    profile: record(s.profile, item, skill, result),
    placementStep: s.placementStep + Number(assessing),
  }
}
