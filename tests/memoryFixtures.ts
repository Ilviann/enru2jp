import { library } from '../src/content'
import { record, type Item, type Profile } from '../src/model'

export const all = library([])
export const sample = (jp: string, kind?: Item['kind']) =>
  all.find((i) => i.jp === jp && (!kind || i.kind === kind))!
export const station = sample('駅はどこですか')
export const locations = [
  station,
  ...['どこ', '学校', '公園', '銀行', '病院', '図書館', '美術館'].map((jp) => sample(jp, 'word')),
]

export function learned(...items: Item[]) {
  let profile: Profile = new Map()
  for (const item of items) {
    const skill = item.kind === 'construction' ? 'Grammar' : 'Reading'
    profile = record(record(profile, item, skill, 'independent'), item, skill, 'independent')
  }
  return profile
}

export const studied = (['kana', 'kanji', 'phrase'] as const).flatMap((kind) =>
  all.filter((i) => i.kind === kind).slice(0, 20),
)
