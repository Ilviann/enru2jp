import { shuffled, starter } from './content'
import { choiceKey, type Item } from './model'

// Keep alternatives that could also translate the cue out of the tile bank.
const interchangeable = {
  ja: [
    ['に', 'へ', 'まで'],
    ['は', 'が', 'を'],
    ['だ', 'です', 'なのです', 'んです'],
    ['ですか', 'のですか'],
    ['でしょう', 'だろう'],
    ['から', 'なので'],
    ['しかし', 'でも'],
    ['けど', 'けれども', 'が'],
    ['なりません', 'いけません'],
    ['いけない', 'いけません'],
    ['名前', 'お名前'],
    ['行く', '行きます'],
    ['読む', '読みます'],
    ['泳ぐ', '泳ぎます'],
    ['帰った', '帰りました'],
    ['買った', '買いました'],
    ['お茶', '茶'],
    ['ぐらい', 'くらい'],
    ['私', '僕'],
  ],
  en: [
    ['a', 'an', 'the'],
    ['i', 'we', 'he', 'she', 'you', 'they', 'it'],
    ['my', 'our', 'his', 'her', 'your', 'their'],
    ['film', 'movie'],
    ['films', 'movies'],
    ['in', 'inside'],
    ['nice', 'good'],
    ['small', 'little'],
    ['however', 'but'],
    ['about', 'around'],
    ['can', 'may'],
    ['big', 'large'],
  ],
}

// Preserve contractions and word order. Long pack translations use short phrases
// so an exercise never requires more than twelve taps in either direction.
export function englishParts(item: Item) {
  const words = item.en
    .split(/\s+/u)
    .map((w) => w.replace(/[,.:;!?]+$/u, ''))
    .filter(Boolean)
  const size = Math.ceil(words.length / 12)
  const chunks: string[] = []
  for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size).join(' '))
  return chunks
}

export function matchesAssembly(item: Item, build: ReturnType<typeof assembly>, selected: string[]) {
  const same = (order: string[]) =>
    order.length === selected.length && order.every((tile, i) => tile === selected[i])
  return same(build.solution) || (build.lang === 'ja' && !!item.alternativeParts?.some(same))
}
export function assembly(item: Item, pool: Item[], direction: 'ja' | 'en') {
  const english = englishParts(item)
  const lang = direction === 'en' && english.length >= 2 ? 'en' : 'ja'
  const solution = lang === 'en' ? english : item.parts!
  const excluded = new Set(solution.map(choiceKey))
  for (const group of interchangeable[lang])
    if (group.some((p) => excluded.has(p))) group.forEach((p) => excluded.add(p))
  const script = lang === 'ja' ? /[\p{Script=Han}ぁ-ゖァ-ヺー]/u : /[a-z]/i
  const decoys: string[] = []
  function collect(items: Item[]) {
    const sentences = shuffled(items.filter((i) => i.parts && i.jp !== item.jp))
    for (const other of sentences) {
      const parts = lang === 'en' ? englishParts(other) : other.parts!
      for (const part of shuffled(parts)) {
        const key = choiceKey(part)
        if (!script.test(part) || excluded.has(key) || (lang === 'ja' && item.jp.includes(part)))
          continue
        excluded.add(key)
        decoys.push(part)
        // Sample from several sentences instead of handing out another complete answer.
        break
      }
      if (decoys.length === solution.length) return
    }
  }
  collect(pool)
  if (decoys.length < solution.length) collect(starter.items)
  return { lang, solution, tiles: shuffled([...solution, ...decoys]) }
}
