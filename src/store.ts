import { openDB } from 'idb'
import {
  type Profile,
  type Pack,
  type Mode,
  type Result,
  type Item,
  type Skill,
  record,
  merge,
  modes,
} from './model'
import { starter, placement } from './content'
import type { DriveSettings } from './drive'

export type State = {
  profile: Profile
  packs: Pack[]
  mode: Mode
  placementStep: number
  revision: number
  drive?: DriveSettings
}
export const initial = (): State => ({
  profile: new Map(),
  packs: [],
  mode: modes[0],
  placementStep: 0,
  revision: 0,
})
export function storage(scope: string) {
  const db = openDB('japanese-tutor:' + scope, 1, {
    upgrade(db) {
      db.createObjectStore('local')
    },
  })
  return {
    async read(): Promise<State> {
      return (await (await db).get('local', 'state')) ?? initial()
    },
    async update(revision: number, change: (current: State) => State): Promise<State> {
      const tx = (await db).transaction('local', 'readwrite')
      const current: State = (await tx.store.get('state')) ?? initial()
      if (current.revision !== revision)
        throw Error('Progress changed in another tab. Reload this tab to continue.')
      const next = { ...change(current), revision: revision + 1 }
      await tx.store.put(next, 'state')
      await tx.done
      return next
    },
  }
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
