// Produce the two independently licensed lookup tables. Run with Node and tsx.
// Input files and the refresh procedure are listed in docs/running.md.
// KANJIDIC2 © James Breen and EDRDG, CC BY-SA 4.0, https://www.edrdg.org/
// KanjiVG © Ulrich Apel, CC BY-SA 3.0, https://kanjivg.tagaini.net/
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { starter } from '../src/content.ts'

const [, , dictionary, shapes] = process.argv
if (!dictionary || !shapes) throw Error('Supply kanjidic2.xml.gz and kanjivg-YYYYMMDD.xml.gz.')
const xml = (file) => gunzipSync(readFileSync(file)).toString()
const dictionaryXml = xml(dictionary)
const shapeXml = xml(shapes)
const entries = {}
const components = {}
const illustrated = new Set(JSON.stringify(starter.items).match(/\p{Script=Han}/gu))
// Only extract the documented scalar elements from the two fixed upstream
// formats. No XML, external entities or SVG markup go into the application.
for (const [, glyph, data] of dictionaryXml.matchAll(
  /<character>\s*<literal>(.)<\/literal>([\s\S]*?)<\/character>/gu,
)) {
  const values = (regex) => [...data.matchAll(regex)].map(([, s]) => s.replaceAll('&amp;', '&'))
  const glosses = values(/<meaning>([^<]+)<\/meaning>/g)
  const on = values(/<reading r_type="ja_on">([^<]+)<\/reading>/g)
  const kun = values(/<reading r_type="ja_kun">([^<]+)<\/reading>/g)
  const radical = Number(data.match(/<rad_value rad_type="classical">(\d+)/)?.[1])
  const strokes = Number(data.match(/<stroke_count>(\d+)/)?.[1])
  if (!strokes || !(radical >= 1 && radical <= 214)) throw Error('Check metadata for ' + glyph)
  entries[glyph] = [glosses.join(', '), on.join(' '), kun.join(' '), radical, strokes]
}

for (const [, id, data] of shapeXml.matchAll(
  /<kanji id="kvg:kanji_([0-9a-f]+)">([\s\S]*?)<\/kanji>/gu,
)) {
  const glyph = String.fromCodePoint(parseInt(id, 16))
  if (!/\p{Script=Han}/u.test(glyph)) continue
  const parts = []
  const groups = []
  let radical = ''
  const paths = ['', '']
  for (const [tag] of data.matchAll(/<g [^>]+>|<\/g>|<path [^>]+>/g)) {
    if (tag === '</g>') groups.pop()
    else if (tag.startsWith('<g ')) {
      const element = tag.match(/kvg:element="(.)"/u)?.[1]
      // These shinjitai have two competing classifications in the source.
      // Highlight the component matching the classical dictionary index.
      const highlighted =
        glyph === '当'
          ? /kvg:radical="jis"/.test(tag)
          : glyph === '歯'
            ? element === '止'
            : /kvg:radical="(general|tradit)"/.test(tag)
      if (highlighted && element) radical = element
      if (element && groups.length && !groups.at(-1).named && !/kvg:part="[2-9]"/.test(tag))
        parts.push(element)
      groups.push({
        highlighted: highlighted || groups.at(-1)?.highlighted,
        named: groups.length && (element || groups.at(-1).named),
      })
    } else if (illustrated.has(glyph)) {
      const d = tag.match(/\bd="([^"]+)"/)?.[1].replace(/^m/, 'M')
      if (!d || !/^M[\dMmCcSsLlQqAaVvHhZzTt.,\s-]+$/.test(d)) throw Error('Check path for ' + glyph)
      // The minus sign can be the only separator between coordinates.
      // Preserve every number, including small negative offsets.
      paths[groups.at(-1)?.highlighted ? 1 : 0] += d
    }
  }
  if (groups.length) throw Error('Check component groups for ' + glyph)
  const row = [radical, parts.filter((p) => p !== glyph).join('')]
  if (paths[0] || paths[1]) row.push(...paths)
  if (row.some(Boolean)) components[glyph] = row
}
if (Object.keys(entries).length < 13000 || Object.keys(components).length < 6000)
  throw Error('Check upstream file formats.')
mkdirSync('data', { recursive: true })
function save(file, source, table) {
  const rows = Object.entries(table).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v))
  const header = '{"source":' + JSON.stringify(source) + ',"entries":{\n'
  writeFileSync('data/' + file + '.json', header + rows.join(',\n') + '\n}}\n')
  console.log(source, rows.length)
}
save('kanjidic', 'KANJIDIC2 ' + dictionaryXml.match(/<date_of_creation>([^<]+)/)[1], entries)
save('kanjivg', 'KanjiVG ' + shapeXml.match(/generated on (\d{4}-\d\d-\d\d)/)[1], components)
