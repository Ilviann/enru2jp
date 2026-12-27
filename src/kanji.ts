import { toKatakana } from 'wanakana'
import type { Item } from './model'

export type Dictionary = Record<
  string,
  [gloss: string, on: string, kun: string, radical: number, strokes: number]
>
export type Components = Record<
  string,
  [radical: string, parts: string, otherPaths?: string, radicalPaths?: string]
>
export type Tables = {
  dictionary: Dictionary
  components: Components
  mnemonics: Record<string, string>
}

// The radical is the dictionary index. Other visible components may be useful
// for recognition even when they have nothing to do with the meaning.
const radicalNames = [
  'one|vertical line|dot|slash|second|hook|two|lid|person|legs',
  'enter|eight|open frame|cover|ice|table|open box|knife|power|wrap',
  'spoon|sideways box|hiding place|ten|divination|seal|cliff|private|again|mouth',
  'enclosure|earth|scholar|go|go slowly|evening|big|woman|child|roof',
  'inch|small|bent leg|corpse|sprout|mountain|river|work|self|cloth',
  'dry|short thread|shelter|long stride|two hands|shoot|bow|snout|hair|step',
  'heart|halberd|door|hand|branch|strike|writing|dipper|axe|direction',
  'without|sun|say|moon|tree|lack|stop|bone|weapon|do not',
  'compare|hair|clan|steam|water|fire|claw|father|crossed lines|split wood',
  'slice|fang|cow|dog|profound|jade|melon|tile|sweet|life',
  'use|rice field|bolt of cloth|sickness|footsteps|white|skin|dish|eye|spear',
  'arrow|stone|altar|track|grain|cave|stand|bamboo|rice|thread',
  'jar|net|sheep|feather|old|beard|plow|ear|brush|meat',
  'minister|self|arrive|mortar|tongue|opposed feet|boat|stopping|color|grass',
  'tiger|insect|blood|go|clothing|cover|see|horn|speech|valley',
  'bean|pig|beast|shell|red|run|foot|body|vehicle|bitter',
  'morning|walk|town|wine jar|distinguish|village|metal|long|gate|hill',
  'catch|short-tailed bird|rain|blue|wrong|face|leather|tanned hide|leek|sound',
  'head|wind|fly|food|neck|fragrance|horse|bone|tall|long hair',
  'fight|fragrant herbs|cauldron|ghost|fish|bird|salt|deer|wheat|hemp',
  'yellow|millet|black|embroidery|frog|tripod|drum|rat|nose|even',
  'teeth|dragon|turtle|flute',
]
  .join('|')
  .split('|')

// Prefer forms covered by common Japanese fonts to the CJK Radicals Supplement.
const forms: Record<string, string> = {
  '⺉': '刂',
  '⺡': '氵',
  '⺢': '氺',
  '⺤': '爫',
  '⺨': '犭',
  '⺭': '礻',
  '⺷': '羊',
  '⻌': '辶',
  '⻏': '阝',
  '⻖': '阝',
  '⻞': '飠',
  '⺕': '彐',
  '⺗': '心',
}
const componentsOnly: Record<string, [string, string]> = {
  亻: ['Person radical', 'にんべん'],
  氵: ['Water radical', 'さんずい'],
  艹: ['Grass radical', 'くさかんむり'],
  犭: ['Animal radical', 'けものへん'],
  宀: ['Roof radical', 'うかんむり'],
  辶: ['Movement radical', 'しんにょう'],
  扌: ['Hand radical', 'てへん'],
  刂: ['Knife radical', 'りっとう'],
  忄: ['Heart radical', 'りっしんべん'],
  灬: ['Fire radical', 'れっか'],
  飠: ['Food radical', 'しょくへん'],
  礻: ['Altar radical', 'しめすへん'],
  罒: ['Net radical', 'あみがしら'],
  耂: ['Old age radical', 'おいかんむり'],
  氺: ['Water radical', 'したみず'],
  爫: ['Claw radical', 'つめかんむり'],
  覀: ['Cover radical', 'にし'],
  々: ['Kanji repetition mark', 'のま'],
}
function radicalGlyph(number: number) {
  return String.fromCodePoint(0x2eff + number).normalize('NFKC')
}
function partName(glyph: string, data: Dictionary[string]) {
  const meaning = componentsOnly[glyph]?.[0] ?? meanings(data[0])[0]
  return meaning?.match(/radical/i) ? radicalNames[data[3] - 1] : meaning
}
function cardReadings(card?: Item) {
  return card
    ? [card.kana, ...(card.alternatives ?? [])].filter((r) => /^[ぁ-ゖァ-ヺー]+$/u.test(r))
    : []
}
function split(value?: string) {
  return value ? value.split(' ') : []
}
function readings(text?: string) {
  // Dots mark the beginning of okurigana. Drop duplicate prefix/suffix readings.
  return [...new Set(split(text).map((s) => s.replaceAll('-', '')))]
}
function meanings(gloss?: string) {
  const values = gloss?.split(', ').filter((s) => !/radical (?:number|\(no\.)/i.test(s))
  return values?.length ? values : gloss ? [gloss] : []
}
export function lookup(glyph: string, tables: Tables, items: Item[]) {
  const { dictionary, components, mnemonics } = tables
  let card: Item | undefined, word: Item | undefined
  for (const item of items) {
    if (item.jp !== glyph) continue
    if (item.kind === 'kanji') card = item
    if (item.kind === 'word') word = item
  }
  const data = dictionary[glyph] ?? dictionary[glyph.normalize('NFKC')]
  const [form, pieces = '', shape, highlight] = components[glyph] ?? []
  const number = data?.[3]
  const radical = number
    ? {
        glyph:
          glyph === '全' || glyph === '夏' || number === 73
            ? radicalGlyph(number)
            : (forms[form] ?? (form || radicalGlyph(number))),
        name: radicalNames[number - 1],
        number,
      }
    : undefined
  const special = componentsOnly[glyph]
  const glosses = meanings(data?.[0])
  const primary = card?.en ?? special?.[0] ?? (glosses[0] || word?.en)
  const definition = primary && primary.slice(0, 1).toUpperCase() + primary.slice(1)
  const other = special
    ? []
    : glosses.filter((m) => !primary?.toLowerCase().split(' or ').includes(m.toLowerCase()))
  const on = special ? [] : readings(data?.[1])
  const kun = special ? [] : readings(data?.[2])
  const taught = cardReadings(card)
  const parts = [...pieces]
    .map((c) => forms[c] ?? c)
    .filter((c) => c !== radical?.glyph && c !== form && dictionary[c] && partName(c, dictionary[c]))
  const words = items.filter((i) => i.kind === 'word' && i.jp.includes(glyph) && i.jp !== glyph)
  if (!words.length && !card) {
    const example =
      word ?? items.find((i) => i.jp.includes(glyph) && i.jp.length > 1 && i.jp.length <= 16)
    if (example) words.push(example)
  }
  const related = items.filter((i) => i.kind === 'kanji' && i.jp !== glyph && dictionary[i.jp])
  // The full dictionary includes rare readings. Only suggest a sound pair
  // when both cards explicitly teach that pronunciation.
  const teaches = (i: Item) => cardReadings(i).some((r) => toKatakana(r) === on[0])
  const sound =
    card && on[0] && teaches(card)
      ? related.find((i) => split(dictionary[i.jp][1]).includes(on[0]) && teaches(i))
      : undefined
  const family = related.find((i) => i !== sound && dictionary[i.jp][3] === number)
  return {
    glyph,
    definition,
    other,
    on,
    kun,
    taught,
    special: special?.[1],
    radical,
    strokes: shape || highlight ? ((shape ?? '') + (highlight ?? '')).split('M').length - 1 : data?.[4],
    shape,
    highlight,
    parts: [...new Set(parts)].map((c) => ({
      glyph: c,
      name: partName(c, dictionary[c]),
    })),
    mnemonic: mnemonics[glyph] ?? card?.note ?? word?.note,
    sound,
    family,
    words,
    card,
  }
}
