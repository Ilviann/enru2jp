import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { starter } from '../src/content'
import { lookup, type Tables } from '../src/kanji'
import { mnemonics } from '../src/mnemonics'
import { initial, storage, clearProgress, practiced } from '../src/store'
import 'fake-indexeddb/auto'

const data = (file: string) => JSON.parse(readFileSync('data/' + file + '.json', 'utf8')).entries
const tables: Tables = { dictionary: data('kanjidic'), components: data('kanjivg'), mnemonics }
const guide = (s: string) => lookup(s, tables, starter.items)

test('each starter character, including notes, examples, grammar slots and components, has a useful guide', () => {
  const glyphs = new Set(JSON.stringify(starter.items).match(/\p{Script=Han}/gu))
  assert.ok(glyphs.size > 650)
  for (const glyph of glyphs) {
    const g = guide(glyph)
    assert.ok(g.definition, glyph)
    assert.ok(g.special || g.on.length || g.kun.length, glyph)
    assert.ok(g.mnemonic && g.mnemonic.length > 10, glyph)
    if (glyph === '々') continue
    assert.ok(g.strokes && g.radical?.name && g.radical.glyph, glyph)
    if (g.highlight) assert.match(g.highlight, /^M[\dMmCcSsLlQqAaVvHhZzTt.,\s-]+$/)
  }
  assert.ok(Object.keys(tables.dictionary).length >= 13000)
})

test('the guide keeps character readings separate from whole-word and imported readings', () => {
  assert.equal(guide('車').definition, 'Car or vehicle')
  assert.equal(guide('車').sound?.jp, '社')
  assert.equal(guide('水').sound, undefined)
  assert.equal(guide('歯').radical?.glyph, '止')
  assert.equal(guide('当').radical?.glyph, '彐')
  assert.equal(guide('艹').strokes, 3)
  assert.deepEqual(guide('車').on, ['シャ'])
  assert.deepEqual(guide('車').kun, ['くるま'])
  assert.deepEqual(guide('駅').radical, { glyph: '馬', number: 187, name: 'horse' })
  assert.ok(guide('駅').highlight && guide('駅').shape)
  assert.ok(guide('駅').parts.some((p) => p.glyph === '尺'))
  assert.equal(guide('休').radical?.glyph, '亻')
  assert.equal(guide('休').radical?.name, 'person')
  assert.equal(guide('海').radical?.name, 'water')
  assert.ok(guide('学').kun.includes('まな.ぶ'))
  assert.ok(guide('鍵').definition)
  assert.equal(guide('々').special, 'のま')
  const added = {
    ...starter.items[0],
    kind: 'kanji' as const,
    jp: '𠮷',
    kana: 'よし',
    en: 'Good luck',
    note: 'Compare the two horizontal strokes.',
    alternatives: ['きち'],
  }
  const custom = lookup(added.jp, tables, [...starter.items, added])
  assert.equal(custom.definition, added.en)
  assert.ok(custom.taught.includes('よし'))
  assert.equal(custom.mnemonic, added.note)
})

test('every kanji diagram retains complete SVG coordinates, including tiny negative offsets', () => {
  const counts: Record<string, number> = { M: 2, C: 6, S: 4 }
  let diagrams = 0
  for (const [glyph, [, , shape, radical]] of Object.entries(tables.components)) {
    if (!shape && !radical) continue
    diagrams++
    for (const data of [shape, radical]) {
      if (!data) continue
      assert.match(data, /^M[\dMCcSs.,\s-]+$/)
      for (const [, command, points] of data.matchAll(/([MCcSs])([^MCcSs]*)/g)) {
        const values = points.match(/-?(?:\d+(?:\.\d*)?|\.\d+)/g)
        assert.ok(values?.length, glyph)
        assert.equal(values.length % counts[command.toUpperCase()], 0, glyph + ' ' + command + points)
      }
    }
  }
  assert.ok(diagrams > 650)
})

test('furigana starts on and remains independent of scores, placement, resets and other settings', async () => {
  assert.equal(initial().showFurigana, true)
  const db = storage('furigana')
  const item = starter.items[0]
  const write = await db.update(0, (s) => ({ ...s, mode: 'Silent', target: 'N4', showFurigana: false }))
  assert.equal((await storage('furigana').read()).showFurigana, false)
  const practice = await db.update(write.revision, (s) =>
    practiced(s, item, 'Reading', 'independent', false),
  )
  const cleared = await db.update(practice.revision, clearProgress)
  assert.deepEqual(await storage('furigana').read(), cleared)
  assert.equal(cleared.showFurigana, false)
  const on = await db.update(cleared.revision, (s) => ({ ...s, showFurigana: true }))
  assert.equal(on.mode, 'Silent')
  assert.equal((await storage('furigana').read()).showFurigana, true)
})
