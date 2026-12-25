import { starter, placement } from './content'
import type { Drive, DriveFile } from './drive'
import { exportData, merge, packSchema, parseData, type Item, type Pack, type Profile } from './model'
import type { State } from './store'

const progressPrefix = 'japanese-tutor-progress-'
const packPrefix = 'japanese-tutor-pack-'
const packName = (pack: Pack) => `${packPrefix}${pack.id}.v${pack.version}.json`
const equal = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

// IndexedDB returns rows in key order. Import and practice can insert the
// same rows in a different order without changing a single skill.
function sameProgress(a: Profile, b: Profile) {
  if (a.size !== b.size) return false
  for (const [key, summary] of a) if (!equal(summary, b.get(key))) return false
  return true
}

// Check again after downloads or an interactive choice, before overwriting a file.
async function checkFiles(drive: Drive, prefix: string, files: DriveFile[]) {
  const latest = await drive.list(prefix)
  if (
    latest.length !== files.length ||
    files.some(
      (file, i) =>
        file.id !== latest[i].id || file.version !== latest[i].version || file.name !== latest[i].name,
    )
  )
    throw Error('Files changed in Google Drive during sync. Try again to include the latest changes.')
}

export async function syncProgress(drive: Drive, state: State, deviceId: string) {
  // Each browser updates its own snapshot so concurrent devices never overwrite each other.
  const name = progressPrefix + deviceId + '.json'
  const files = await drive.list(progressPrefix)
  let profile = state.profile
  let own: { file: DriveFile; profile: Profile } | undefined
  for (const file of files) {
    const raw = await drive.read(file)
    let remote: Profile
    try {
      remote = parseData(raw)
    } catch {
      throw Error('Invalid progress in Google Drive. No progress was changed.')
    }
    if (file.name === name) own = { file, profile: remote }
    profile = merge(profile, remote)
  }
  if (profile.size && (!own || !sameProgress(profile, own.profile))) {
    const data = exportData(profile)
    // A union of two valid profiles can exceed the file format's entry limit.
    if (data.elements.length > 100000) throw Error('Combined progress exceeds 100,000 entries.')
    await checkFiles(drive, progressPrefix, files)
    await drive.write(name, data, own?.file)
  }
  const placementStep = !state.profile.size && profile.size ? placement.length : state.placementStep
  return { profile, placementStep }
}

type Copy = { pack: Pack; file?: DriveFile }
function firstDifference(options: Copy[]) {
  const first = options[0].pack
  for (let index = 0; index < first.items.length; index++) {
    const entry: Item = first.items[index]
    for (const { pack } of options.slice(1)) {
      const other: Item | undefined = pack.items[index]
      if (!other) return
      if (equal(entry, other)) continue
      const fields = Object.keys({ ...entry, ...other }) as (keyof Item)[]
      const field = fields.find((key) => !equal(entry[key], other[key]))
      if (field) return { index, field }
    }
  }
}
type PackConflict = {
  id: string
  version: number
  options: Copy[]
  difference: ReturnType<typeof firstDifference>
}
export type PackPlan = {
  files: DriveFile[]
  groups: Copy[][]
  conflicts: PackConflict[]
}

export async function preparePacks(drive: Drive, local: Pack[]): Promise<PackPlan> {
  // Versioned names avoid replacing a newer pack with an older simultaneous upload.
  const files = await drive.list(packPrefix)
  const latest = new Map<string, { version: number; files: DriveFile[] }>()
  for (const pack of local) latest.set(pack.id, { version: pack.version, files: [] })
  for (const file of files) {
    const match = /^([a-z0-9][a-z0-9._-]*)\.v(\d+)\.json$/.exec(file.name.slice(packPrefix.length))
    if (!match || match[1] === starter.id) continue
    const id = match[1],
      version = Number(match[2])
    const current = latest.get(id)
    if (!current || version > current.version) latest.set(id, { version, files: [file] })
    else if (version === current.version) current.files.push(file)
  }
  const groups: Copy[][] = []
  const conflicts: PackConflict[] = []
  for (const [id, { version, files }] of latest) {
    const group: Copy[] = []
    const pack = local.find((p) => p.id === id && p.version === version)
    if (pack) group.push({ pack })
    for (const file of files) {
      const parsed = packSchema.safeParse(await drive.read(file))
      if (!parsed.success || packName(parsed.data) !== file.name)
        throw Error(`Invalid pack “${id}” in Google Drive. No packs were changed.`)
      group.push({ pack: parsed.data, file })
    }
    groups.push(group)
    const options = group.filter((copy, i) => group.findIndex((c) => equal(c.pack, copy.pack)) === i)
    if (options.length > 1)
      conflicts.push({ id, version, options, difference: firstDifference(options) })
  }
  return { files, groups, conflicts }
}

export async function syncPacks(
  drive: Drive,
  local: Pack[],
  plan: PackPlan,
  choices = new Map<string, Pack>(),
) {
  const packs = [...local]
  const uploads: Copy[] = []
  let received = 0
  for (const group of plan.groups) {
    const first = group[0].pack
    const conflict = plan.conflicts.find((c) => c.id === first.id)
    const selected = conflict ? choices.get(first.id) : first
    if (!selected || !group.some((c) => c.pack === selected)) throw Error('Choose a copy for each pack.')
    const remote = group.filter((c) => c.file)
    if (!remote.length) uploads.push({ pack: selected })
    for (const copy of remote) {
      if (!equal(selected, copy.pack)) uploads.push({ pack: selected, file: copy.file })
    }
    const index = packs.findIndex((p) => p.id === selected.id)
    if (index < 0 || !equal(packs[index], selected)) {
      if (index >= 0) packs.splice(index, 1)
      packs.push(selected)
      received++
    }
  }
  await checkFiles(drive, packPrefix, plan.files)
  for (const { pack, file } of uploads) await drive.write(packName(pack), pack, file)
  return { packs, received, uploaded: uploads.length }
}
