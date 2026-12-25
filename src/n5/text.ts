import type { UsageExample } from '../model'

// Keep each reading with the kanji it belongs to. Adjacent words become a single
// ruby group in japanese-pack/1, even across a sentence tile boundary.
export function japanese(source: string) {
  const readings: string[] = []
  const kana = source.replace(/(?:\p{Script=Han}+\[[ぁ-ゖァ-ヺー]+\])+/gu, (group) => {
    const reading = group.replace(/\p{Script=Han}+|\[|\]/gu, '')
    readings.push(reading)
    return reading
  })
  if (/[\p{Script=Han}\[\]]/u.test(kana)) throw Error('Check kanji readings in ' + source)
  const jp = source.replace(/\[[ぁ-ゖァ-ヺー]+\]/gu, '')
  return { jp, kana, readings }
}

export function example(source: string, translation: string): UsageExample {
  const { jp, readings } = japanese(source)
  return { example: jp, translation, readings }
}

export function headword(source: string) {
  const { jp, kana, readings } = japanese(source)
  return { jp, kana, ...(readings.length > 1 ? { jpReadings: readings } : {}) }
}
