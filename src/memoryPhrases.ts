import type { Generator } from './generation'
import { familiar, identity, readingParts, type Item, type Profile } from './model'
import { verbForms } from './n5/drills'
import { japanese } from './n5/text'

// Only particles and endings in the same position in a learned model can
// stand on their own. Fixed vocabulary needs a learned word just like a slot.
const grammar = new Set(
  'は が を に の と で へ か も ね よ や から まで です ですか だ じゃない でした ではありません ではありませんでした じゃなかった でしょう こと なあ のですか という すぎます しか だけ んです'.split(
    ' ',
  ),
)

// Explicit dictionary forms for fixed tiles. Never guess a word from a shared
// kanji or a prefix (e.g. 行く and 行う). An unsupported form stays in practice.
const dictionary = new Map([
  ['好[す]きです', '好[す]き'],
  ['嫌[きら]いです', '嫌[きら]い'],
  ['上手[じょうず]です', '上手[じょうず]'],
  ['下手[へた]です', '下手[へた]'],
  ['行[い]きます', '行[い]く'],
  ['行[い]った', '行[い]く'],
  ['来[き]ました', '来[く]る'],
  ['きます', '来[く]る'],
  ['飲[の]みます', '飲[の]む'],
  ['食[た]べて', '食[た]べる'],
  ['買[か]います', '買[か]う'],
  ['買[か]いました', '買[か]う'],
  ['買[か]った', '買[か]う'],
  ['買[か]って', '買[か]う'],
  ['待[ま]って', '待[ま]つ'],
  ['きれいな', 'きれい'],
  ['高[たか]くない', '高[たか]い'],
  ['冷[つめ]たくなかった', '冷[つめ]たい'],
  ['いません', 'いる'],
  ['います', 'いる'],
  ['あります', 'ある'],
  ['ありません', 'ある'],
  ['します', 'する'],
  ['しました', 'する'],
  ['できます', 'できる'],
  ['なりました', 'なる'],
])

function modelTiles(item: Item) {
  if (item.jp === item.kana) return item.parts
  const chunks = readingParts(item)
  if (chunks.length === 1) return
  const readings = chunks.flatMap(({ reading }) => (reading ? [reading] : []))
  let index = 0
  const tiles = item.parts?.map((part) =>
    part.replace(/\p{Script=Han}+/gu, (text) => text + '[' + readings[index++] + ']'),
  )
  // Older packs may only give a reading for the entire phrase. Don't guess
  // boundaries between multiple kanji groups or split a compound in a tile.
  return index === readings.length ? tiles : undefined
}

// A slot may contain several tiles. Only accept an unambiguous alignment to
// the original model, including any particles inside the paired fragments.
function slotWidths(g: Generator, space: number) {
  const sizes = g.slots.map((slot) => new Set(slot.map(([jp]) => jp.split('|').length)))
  const first = [...sizes[0]].filter((n) => (sizes[1] ? sizes[1].has(space - n) : n === space))
  if (first.length === 1) return [first[0], space - first[0]]
}

// Check each slot once, before combining it with any of the other slots.
export function learnedGenerator(
  item: Item,
  profile: Profile,
  words: ReadonlySet<string>,
): Generator | undefined {
  const g = item.generator
  if (!g || item.kind !== 'construction' || !item.pattern) return
  const { kind, jp, kana, pattern } = item
  if (!familiar(profile, { kind, jp, kana }) || !familiar(profile, { pattern })) return
  const model = modelTiles(item)
  const frame = g.jp.split('|')
  if (!model) return
  const widths = slotWidths(g, model.length - frame.length + g.slots.length)
  if (!widths) return
  function known(tile: string, original: string) {
    if (grammar.has(tile) || grammar.has(original)) return tile === original
    const verb = verbForms.get(tile)
    if (verb?.form !== verbForms.get(original)?.form) return false
    if (!verb && tile !== original && (dictionary.has(original) || dictionary.has(tile))) return false
    const word = verb?.word ?? dictionary.get(tile) ?? tile
    try {
      return words.has(identity({ kind: 'word', ...japanese(word) }))
    } catch {
      // Some packs annotate a compound across two tiles. A partial reading
      // cannot prove that either tile is a familiar word.
      return false
    }
  }
  const slots: Generator['slots'] = []
  let index = 0
  for (const tile of frame) {
    if (tile.startsWith('{')) {
      const slot = Number(tile[1])
      slots[slot] = g.slots[slot].filter(([jp]) => {
        const parts = jp.split('|')
        return parts.length === widths[slot] && parts.every((t, i) => known(t, model[index + i]))
      })
      if (!slots[slot].length) return
      index += widths[slot]
    } else {
      if (tile !== model[index] || !known(tile, model[index])) return
      index++
    }
  }
  return { ...g, slots }
}
