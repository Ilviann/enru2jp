import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { starter } from '../src/content'
import { combinations, phraseAt } from '../src/generation'
import { checks, inJapanese, kinds, spoken, type Check } from '../src/memory'
import {
  exportData,
  identity,
  parseData,
  personal,
  record,
  totals,
  type Item,
  type Profile,
} from '../src/model'
import { learned, locations, sample, station, studied } from './memoryFixtures'
import { click, go, openCard, simulatedVoice } from './practice'

function written(label: Locator) {
  return label.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement
    copy.querySelectorAll('rt').forEach((rt) => rt.remove())
    return copy.textContent!.trim()
  })
}
async function progress(page: Page) {
  await click(page, 'Data')
  const download = page.waitForEvent('download')
  await click(page, 'Export progress')
  return parseData(JSON.parse(await readFile(await (await download).path(), 'utf8')))
}

const initial = learned(...studied)
async function importProgress(page: Page, profile = initial) {
  await click(page, 'Data')
  await page.locator('input[type=file]').setInputFiles({
    name: 'practice.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exportData(profile))),
  })
  await click(page, 'Import')
  await expect(page.getByText('Progress merged.')).toBeVisible()
  await click(page, 'Study')
}

const forms = (item: Item) =>
  item.generator
    ? Array.from({ length: combinations(item.generator) }, (_, i) => phraseAt(item.generator!, i))
    : []
const phrases = starter.items.filter((i) => i.kind === 'phrase' || i.kind === 'construction')
const pairs = [...phrases, ...phrases.flatMap(forms)]

test.describe('phone touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 } })

  test('a kanji tap inside a listening choice opens a quiet guide and a kana tap selects the phrase', async ({
    page,
  }, info) => {
    await simulatedVoice(page)
    await go(page)
    const other = sample('すみません')
    const profile = record(learned(...locations, other), other, 'Listening', 'independent')
    await importProgress(page, record(profile, station, 'Listening', 'missed'))
    await page.getByRole('button', { name: 'Memory check' }).tap()
    await page.getByRole('button', { name: 'Phrases', exact: true }).tap()
    await page.getByRole('button', { name: 'Audio to Japanese' }).tap()
    const answer = await correctAnswer(page, 'transcribe')
    expect(answer).toMatch(/はどこですか$/)
    const shown = await page
      .locator('.choices .answerChoice')
      .evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent))
    expect(shown.sort()).toEqual(
      locations
        .slice(2)
        .map((w) => w.jp + 'はどこですか')
        .sort(),
    )
    const option = page
      .locator('.lookupChoice')
      .filter({ has: page.getByRole('button', { name: answer, exact: true }) })
    const glyph = option.locator('.kanji').first()
    await glyph.tap()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Memory aids')
    await expect(dialog.locator('.audio')).toHaveCount(0)
    await expect(page.locator('.feedback')).toHaveCount(0)
    await expect(page.locator('body')).toHaveAttribute('data-stopped', 'yes')
    await page.screenshot({ path: info.outputPath('touch-guide.png') })
    await dialog.getByRole('button', { name: 'Close kanji guide' }).tap()
    await expect(page.getByText('Kanji help used')).toBeVisible()
    await expect(page.locator('.choices .answerChoice:enabled')).toHaveCount(6)
    await page.getByRole('button', { name: 'Replay phrase' }).tap()
    await expect(page.locator('body')).toHaveAttribute('data-said', answer)
    // Hit the kana itself, away from both the arrow and the kanji.
    const point = await option.locator('.word').evaluate((el) => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      const range = document.createRange()
      range.selectNodeContents(el.lastChild!)
      const b = range.getBoundingClientRect()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    })
    await page.touchscreen.tap(point.x, point.y)
    await expect(page.locator('.feedback')).toContainText('Correct with help')
    await expect(page.locator('.feedback .audio')).toBeVisible()
    await click(page, 'Finish')
    const saved = (await progress(page)).get(identity(station))!.skills.Listening!
    expect(saved.attempts).toBe(2)
    expect(saved.assisted).toBe(1)
  })
})

async function correctAnswer(page: Page, kind: Check) {
  const options = page.locator('.choices .answerChoice')
  await expect(options).toHaveCount(6)
  const texts = await options.evaluateAll((nodes) =>
    nodes.map((n) => n.getAttribute('aria-label') ?? n.textContent),
  )
  const candidates =
    kind === 'kanji' || kind === 'kana' ? starter.items.filter((i) => i.kind === kind) : pairs
  const prompt = spoken(kind)
    ? await page.locator('body').getAttribute('data-said')
    : kind === 'translate'
      ? await page.locator('.cue').innerText()
      : await written(page.locator('.jp .word'))
  const answers = candidates
    .filter((i) => (kind === 'translate' ? i.en : i.jp) === prompt)
    .map((i) => (inJapanese(kind) ? i.jp : i.en))
  const match = answers.find((ans) => texts.includes(ans))
  expect(match, JSON.stringify({ kind, prompt, answers, texts })).toBeTruthy()
  return match!
}

test('a new learner sees how to unlock Memory check and can start a lesson offline', async ({
  page,
  context,
}, info) => {
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:disabled')).toHaveCount(6)
  await expect(page.locator('.memoryMenu')).toContainText('two distinct answers')
  await expect(page.locator('.memoryMenu')).toContainText('Reading score of at least 50%')
  await expect(page.locator('.choices')).toHaveCount(0)
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('memory-empty-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  await click(page, 'Start practice')
  await expect(page.getByRole('button', { name: 'Try it' })).toBeVisible()
  await click(page, 'Finish')
  await click(page, 'Data')
  await expect(page.getByRole('button', { name: 'Export progress' })).toBeDisabled()
})

test('practice unlocks a short check, and only the original retry survives a drop in score', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await simulatedVoice(page)
  await go(page)
  await importProgress(page, record(learned(sample('あ')), sample('い'), 'Reading', 'missed'))
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(0)
  await openCard(page, 'い', 'kana')
  await click(page, 'Practice this')
  await click(page, 'Try it')
  await click(page, 'i')
  await click(page, 'Finish')
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Kana to romaji' })).toBeEnabled()
  await page.screenshot({ path: info.outputPath('memory-partial.png'), fullPage: true })
  await click(page, 'Mixed check')
  await expect(page.locator('.sessionTop')).toContainText('1 of 1')
  const prompt = await written(page.locator('.jp .word'))
  expect(['あ', 'い']).toContain(prompt)
  const choices = page.locator('.choices .answerChoice')
  expect((await choices.allTextContents()).sort()).toEqual(['a', 'i'])
  await page.screenshot({ path: info.outputPath('memory-short.png'), fullPage: true })
  await click(page, 'Show answer')
  await click(page, 'See results')
  await expect(page.getByRole('button', { name: 'Another round' })).toBeDisabled()
  await click(page, 'Retry 1')
  expect(await written(page.locator('.jp .word'))).toBe(prompt)
  expect((await choices.allTextContents()).sort()).toEqual(['a', 'i'])
  await click(page, 'Skip')
  await click(page, 'Choose a check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(0)
  await page.reload()
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(0)
  const saved = personal(await progress(page))
  expect(saved).toHaveLength(2)
  expect(totals(saved, 'Reading').attempts).toBe(5)
})

test('imported beginner progress supports kana rounds and focused word checks offline', async ({
  page,
  context,
}, info) => {
  const kana = [...'あいうえおきアイウエオシ'].map((jp) => sample(jp, 'kana'))
  const words = ['駅', '電車', '鍵', '入口', '出口', '宝箱'].map((jp) => sample(jp, 'word'))
  let profile: Profile = new Map()
  for (const item of [...kana, ...words, sample('すみません'), sample('水をください')])
    profile = record(profile, item, 'Reading', 'independent')
  await simulatedVoice(page)
  await go(page)
  await importProgress(page, profile)
  await context.setOffline(true)
  await page.reload()
  await click(page, 'Memory check')
  await expect(page.locator('.memoryIntro')).toContainText('12 kana · 6 words · 2 phrases')
  await expect(page.getByRole('button', { name: 'Both' })).toHaveAttribute('aria-pressed', 'true')
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('memory-words-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  const seen = new Set<string>()
  for (const start of ['Kana to romaji', 'Another round']) {
    await click(page, start)
    for (let i = 0; i < 6; i++) {
      await expect(page.locator('.sessionTop')).toContainText(i + 1 + ' of 6')
      seen.add(await written(page.locator('.jp .word')))
      await click(page, 'Skip')
    }
  }
  expect(seen).toEqual(new Set(kana.map((i) => i.jp)))
  await click(page, 'Choose a check')
  await click(page, 'Words')
  await click(page, 'English to Japanese')
  await expect(page.locator('.sessionTop')).toContainText('1 of 6')
  const prompt = await page.locator('.cue').innerText()
  const correct = words.find((word) => word.en === prompt)!
  for (const word of words)
    await expect(
      page.locator('.choices').getByRole('button', { name: word.jp, exact: true }),
    ).toBeVisible()
  await page.screenshot({ path: info.outputPath('memory-translate-word.png'), fullPage: true })
  await click(page, correct.jp)
  await expect(page.locator('.feedback .success')).toHaveText('Correct')
  await click(page, 'Finish')
  await click(page, 'Memory check')
  await click(page, 'Words')
  await click(page, 'Audio to English')
  await expect(page.locator('body')).toHaveAttribute('data-said', /^[ぁ-ゖ]+$/u)
  const sound = await page.locator('body').getAttribute('data-said')
  const heard = words.find((word) => word.kana === sound)!
  await click(page, 'Replay word')
  await click(page, heard.en)
  await expect(page.locator('.feedback .success')).toHaveText('Correct')
  await click(page, 'Finish')
  const saved = await progress(page)
  expect(saved.get(identity(correct))?.skills.Recall?.independent).toBe(1)
  expect(saved.get(identity(heard))?.skills.Listening?.independent).toBe(1)
  expect(personal(saved)).toHaveLength(kana.length + words.length + 2)
})

test('Start practice teaches missing topic words first and respects a skipped introduction', async ({
  page,
  context,
}) => {
  const topic = sample('今日は休みです')
  await go(page)
  await importProgress(page, record(new Map(), topic, 'Reading', 'independent'))
  await page.getByRole('button', { name: /Silent/ }).click()
  await context.setOffline(true)
  await click(page, 'Start practice')
  await expect(page.locator('.detail .definition')).toHaveText('Today')
  await click(page, 'Skip')
  await expect(page.locator('.detail .definition')).not.toHaveText('Today')
  await click(page, 'Finish')
  expect(personal(await progress(page))).toHaveLength(1)
})

test('Start practice rehearses the taught sentence before generating new combinations', async ({
  page,
  context,
}) => {
  const topic = sample('今日は休みです')
  let profile = record(new Map(), topic, 'Reading', 'independent')
  for (const jp of ['今日', '休み'])
    profile = record(profile, sample(jp, 'word'), 'Reading', 'independent')
  profile = record(profile, sample('休み', 'word'), 'Recall', 'independent')
  await go(page)
  await importProgress(page, profile)
  await page.getByRole('button', { name: /Silent/ }).click()
  await context.setOffline(true)
  await click(page, 'Start practice')
  await expect(page.locator('.exercise h1')).toHaveText('Build the sentence in Japanese')
  await expect(page.locator('.cue')).toHaveText('Today is a day off')
  const tiles = page.getByRole('group', { name: 'Available tiles' })
  for (const name of topic.parts!) await tiles.getByRole('button', { name, exact: true }).click()
  await click(page, 'Check answer')
  await expect(page.locator('.feedback .success')).toHaveText('Correct')
  await click(page, 'Finish')
  const saved = await progress(page)
  expect(saved.get(identity(topic))?.skills.Grammar?.independent).toBe(1)
  expect(personal(saved)).toHaveLength(3)
})

test('Memory check practices all six directions offline with a Japanese device voice and saves each skill', async ({
  page,
  context,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  await importProgress(page)
  await context.setOffline(true)
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('ready-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(6)
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('memory-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  await click(page, 'Mixed check')
  const kindsSeen = new Set<Check>()
  for (let i = 0; i < 6; i++) {
    await expect(page.locator('.sessionTop')).toContainText(i + 1 + ' of 6')
    const name = await page.locator('.eyebrow').innerText()
    const kind = kinds.find((k) => checks[k].name.toLowerCase() === name.trim().toLowerCase())!
    expect(kind).toBeTruthy()
    kindsSeen.add(kind)
    if (spoken(kind)) {
      await expect(page.locator('body')).toHaveAttribute('data-language', 'ja-JP')
      await expect(page.locator('body')).toHaveAttribute('data-speed', '0.94')
      await expect(page.locator('.choices .audio,.memoryQuestion .jp,.memoryQuestion .cue')).toHaveCount(
        0,
      )
      const said = await page.locator('body').getAttribute('data-said')
      await click(page, 'Play slowly')
      await expect(page.locator('body')).toHaveAttribute('data-speed', '0.65')
      await click(page, 'Replay phrase')
      await expect(page.locator('body')).toHaveAttribute('data-said', said!)
    }
    const answer = await correctAnswer(page, kind)
    await page.screenshot({ path: info.outputPath('check-' + kind + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
    await expect(page.locator('button button')).toHaveCount(0)
    await page.locator('.choices').getByRole('button', { name: answer, exact: true }).click()
    await expect(page.locator('.feedback .success')).toHaveText('Correct')
    await expect(page.locator('.feedback .memoryPair .audio')).toHaveCount(1)
    if (spoken(kind)) await expect(page.locator('body')).toHaveAttribute('data-stopped', 'yes')
    await click(page, i === 5 ? 'See results' : 'Next')
  }
  expect([...kindsSeen].sort()).toEqual([...kinds].sort())
  await expect(page.locator('.reviewRow')).toHaveCount(6)
  await expect(page.locator('.memoryReview')).toContainText('6 of 6')
  await expect(page.getByRole('button', { name: /Retry/ })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('memory-results.png'), fullPage: true })
  await click(page, 'Another round')
  await click(page, 'Finish')
  await page.reload()
  const records = personal(await progress(page))
  expect(totals(records, 'Reading').independent).toBe(
    totals(personal(initial), 'Reading').independent + 3,
  )
  expect(totals(records, 'Listening').independent).toBe(2)
  expect(totals(records, 'Recall').independent).toBe(1)
  expect(records.map(identity).sort()).toEqual(studied.map(identity).sort())
})

test('the text-to-speech switch persists and is independent of furigana and Silent mode', async ({
  page,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  await importProgress(page)
  await click(page, 'Options')
  const speech = page.getByRole('switch', { name: 'Use text-to-speech' })
  const ruby = page.getByRole('switch', { name: 'Show furigana' })
  await expect(speech).toBeChecked()
  await expect(ruby).toBeChecked()
  await expect(page.getByText('Test Japanese · Available offline')).toBeVisible()
  await page.screenshot({ path: info.outputPath('reading-options.png'), fullPage: true })
  await click(page, 'Test voice')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'こんにちは。日本語の音声です。')
  await speech.click()
  await expect(speech).not.toBeChecked()
  await expect(page.locator('body')).toHaveAttribute('data-stopped', 'yes')
  await expect(page.getByRole('button', { name: 'Test voice' })).toHaveCount(0)
  await expect(ruby).toBeChecked()
  await page.reload()
  await expect(page.getByText(/No Japanese voice/)).toHaveCount(0)
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:disabled')).toHaveCount(2)
  await expect(page.getByText('Turn on text-to-speech in Options to listen.')).toBeVisible()
  await click(page, 'Mixed check')
  await expect(page.locator('.sessionTop')).toContainText('1 of 4')
  await expect(page.locator('.audio')).toHaveCount(0)
  await click(page, 'Finish')
  await openCard(page, '駅', 'word')
  await expect(page.locator('.expanded .audio')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Listen and answer', exact: true })).toBeDisabled()
  await page.locator('.expanded .jp .kanji').first().click()
  await expect(page.locator('dialog')).toContainText('horse')
  await expect(page.locator('dialog .audio')).toHaveCount(0)
  await click(page, 'Close kanji guide')
  await click(page, 'Options')
  await expect(speech).not.toBeChecked()
  await speech.click()
  await expect(speech).toBeChecked()
  await click(page, 'Study')
  await page.getByRole('button', { name: /Silent/ }).click()
  await expect(page.getByRole('button', { name: /Silent/ })).toHaveAttribute('aria-pressed', 'true')
  await click(page, 'Options')
  await expect(speech).toBeChecked()
  await expect(page.getByText(/Silent mode pauses playback/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Test voice' })).toHaveCount(0)
  await click(page, 'Study')
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:disabled')).toHaveCount(2)
  await click(page, 'Back to study')
  await page.getByRole('button', { name: /Headphones/ }).click()
  await click(page, 'Memory check')
  await expect(page.locator('.checkType:enabled')).toHaveCount(6)
})

test('voice availability can change while the menu or a listening question is open', async ({
  page,
  context,
}) => {
  await simulatedVoice(page)
  await go(page)
  await importProgress(page)
  await page.evaluate(() => {
    document.body.dataset.voice = 'none'
    window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
  })
  await click(page, 'Memory check')
  await expect(page.getByText(/Listening needs a Japanese voice/)).toBeVisible()
  await expect(page.locator('.checkType:disabled')).toHaveCount(2)
  await page.evaluate(() => {
    document.body.dataset.voice = 'remote'
    window.dispatchEvent(new Event('focus'))
  })
  await click(page, 'Audio to Japanese')
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await context.setOffline(true)
  await expect(page.getByText(/Japanese audio is unavailable/)).toBeVisible()
  await expect(page.locator('.choices')).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-stopped', 'yes')
  await click(page, 'Skip')
  await page.evaluate(() => {
    document.body.dataset.voice = 'local'
    window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
  })
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await expect(page.locator('body')).not.toHaveAttribute('data-stopped', 'yes')
  await click(page, 'Finish')
  expect(await progress(page)).toEqual(initial)
})

test('furigana is a persistent global setting and compound guides work on a first tap offline', async ({
  page,
  context,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await click(page, 'Library')
  await page.getByLabel('Filter by type').selectOption('word')
  await page.getByLabel('Search').fill('電車')
  const summary = page.locator('summary').first()
  await summary.getByRole('button', { name: 'Look up 電', exact: true }).click()
  const guide = page.getByRole('dialog')
  await expect(guide).toContainText('Electricity')
  await expect(guide).toContainText('rain')
  await expect(page.locator('.expanded')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  await expect(summary.getByRole('button', { name: 'Look up 電', exact: true })).toBeFocused()
  await summary.locator('svg').click()
  const train = page.locator('.expanded .jp .word')
  await expect(train.locator('rt')).toHaveText('でんしゃ')
  await expect(train.locator('ruby button')).toHaveCount(2)
  await train.getByRole('button', { name: 'Look up 車' }).click()
  await expect(guide).toHaveAccessibleName('Kanji guide for 車')
  await expect(guide).toContainText('Car or vehicle')
  await expect(guide).toContainText('シャ')
  await expect(guide).toContainText('くるま')
  await expect(guide).toContainText('axle')
  await expect(guide.locator('.guideFacts')).toContainText('でんしゃ')
  await expect(guide.getByRole('button', { name: 'Look up 車' })).toHaveCount(0)
  await click(page, 'Play Kun’yomi')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'くるま')
  await guide.locator('.guideFacts').getByRole('button', { name: 'Look up 電' }).click()
  await expect(guide).toHaveAccessibleName('Kanji guide for 電')
  await expect(guide.locator('.guideFacts')).toContainText('rain')
  await expect(guide.locator('svg[role=img] path').last()).toHaveAttribute('d', /^M.+/)
  await expect(guide.locator('.guideMemory')).toContainText('lightning')
  await page.screenshot({ path: info.outputPath('electricity-guide.png') })
  await click(page, 'Back to 車')
  await expect(guide).toContainText('Car or vehicle')
  await page.mouse.click(4, 4)
  await expect(guide).toHaveCount(0)
  await expect(train.locator('rt')).toHaveText('でんしゃ')
  await click(page, 'Options')
  const ruby = page.getByRole('switch', { name: 'Show furigana' })
  await ruby.click()
  await expect(ruby).not.toBeChecked()
  await expect(page.locator('rt')).toHaveCount(0)
  await page.reload()
  await openCard(page, '電車', 'word')
  await expect(page.locator('rt')).toHaveCount(0)
  await expect(train).toHaveText('電車')
  await train.getByRole('button', { name: 'Look up 電' }).click()
  await expect(guide).toContainText('でんしゃ')
  await expect(guide.locator('rt')).toHaveCount(0)
  await click(page, 'Close kanji guide')
  await openCard(page, '鍵', 'word')
  await page.locator('.expanded .jp .kanji').click()
  await expect(guide).toContainText('Key')
  await expect(guide).toContainText('metal')
  await expect(guide).toContainText('かぎ')
  await page.setViewportSize({ width: 320, height: 540 })
  await page.screenshot({ path: info.outputPath('key-guide.png') })
  expect(await guide.evaluate((el) => el.scrollWidth === el.clientWidth)).toBe(true)
  await click(page, 'Close kanji guide')
  await click(page, 'Options')
  await ruby.click()
  await expect(page.locator('rt')).toHaveText('にほんご')
  await click(page, 'Data')
  await expect(page.getByRole('button', { name: 'Export progress' })).toBeDisabled()
})

test('generated examples rotate offline and assembling a variant records its source syntax', async ({
  page,
  context,
}, info) => {
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await openCard(page, '駅はどこですか', 'construction')
  const generated = forms(station)
  const extra = page.locator('.example').filter({ hasText: 'Same pattern, new words' })
  const jp = extra.locator('[lang=ja]').first()
  const first = await written(jp)
  await extra.getByRole('button', { name: /Another/ }).click()
  const next = await written(jp)
  expect(next).not.toBe(first)
  const example = generated.find((g) => g.jp + '。' === next)!
  await expect(extra).toContainText(example.en)
  await expect(extra.locator('rt')).toHaveText(example.jpReadings!)
  await page.screenshot({ path: info.outputPath('generated-card.png'), fullPage: true })
  await click(page, 'Build a new sentence')
  await expect(page.locator('.pattern')).toContainText('New sentence')
  const cue = await page.locator('.cue').innerText()
  const phrase = generated.find((g) => g.en === cue)!
  expect(phrase.jp).not.toEqual(station.jp)
  const bank = page.getByRole('group', { name: 'Available tiles' })
  const target = page.getByRole('group', { name: 'Your sentence' })
  const tile = bank.getByRole('button', { name: phrase.parts[0], exact: true })
  await tile
    .locator('..')
    .getByRole('button', { name: /Look up/ })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toContainText('Memory aids')
  await click(page, 'Close kanji guide')
  await expect(target.locator('.tileChoice')).toHaveCount(0)
  await expect(page.locator('.exercise')).toContainText('Kanji help used')
  for (const name of phrase.parts) await bank.getByRole('button', { name, exact: true }).click()
  await click(page, 'Check answer')
  await expect(page.locator('.feedback')).toContainText('Correct with help')
  await expect(page.locator('.feedback')).toContainText(phrase.jp)
  await click(page, 'Finish')
  const result = await progress(page)
  expect(result.get(identity(station))?.skills.Grammar?.assisted).toBe(1)
  expect([...result.values()].find((e) => e.kind === 'syntax')?.jp).toBe(station.pattern)
  expect(result.has(identity({ kind: 'construction', ...phrase }))).toBe(false)
})

test('Memory check keeps guide suggestions familiar while Library shows the full guide', async ({
  page,
}) => {
  await go(page)
  await importProgress(
    page,
    learned(sample('車', 'kanji'), sample('木', 'kanji'), sample('電車', 'word')),
  )
  await click(page, 'Memory check')
  await click(page, 'Kanji meaning')
  const prompt = page.locator('.jp .word')
  const dialog = page.getByRole('dialog')
  for (let i = 0; i < 2; i++) {
    const jp = await written(prompt)
    await prompt.locator('.kanji').click()
    await expect(dialog).toContainText('Memory aids')
    await expect(dialog).toContainText('Radical')
    await expect(dialog.locator('.guideExample')).toHaveCount(0)
    if (jp === '車') {
      await expect(dialog.locator('.guideWords .word')).toHaveCount(1)
      expect(await written(dialog.locator('.guideWords .word'))).toBe('電車')
    } else {
      expect(jp).toBe('木')
      await expect(dialog.locator('.guideWords')).toHaveCount(0)
    }
    await click(page, 'Close kanji guide')
    await click(page, 'Skip')
  }
  await click(page, 'Finish')
  await openCard(page, '車', 'kanji')
  await page.locator('.expanded .jp .kanji').first().click()
  await expect(dialog.locator('.guideWords .word')).toHaveCount(2)
})

test('kanji help, incorrect answers, skips, and retry are distinct in a focused check', async ({
  page,
}, info) => {
  await go(page)
  await importProgress(page)
  await click(page, 'Memory check')
  await click(page, 'Kanji meaning')
  const first = await correctAnswer(page, 'kanji')
  await page.locator('.jp .kanji').click()
  await expect(page.getByRole('dialog')).toContainText(first)
  await click(page, 'Close kanji guide')
  await expect(page.locator('.feedback')).toHaveCount(0)
  await click(page, first)
  await expect(page.locator('.feedback')).toContainText('Correct with help')
  await click(page, 'Next')
  const second = await correctAnswer(page, 'kanji')
  const wrong = (await page.locator('.choices .answerChoice').allTextContents()).find(
    (text) => text !== second,
  )!
  await click(page, wrong)
  await expect(page.locator('.feedback')).toContainText('You chose “' + wrong + '”')
  await expect(page.locator('.feedback')).toContainText(second)
  await click(page, 'Next')
  await click(page, 'Show answer')
  await click(page, 'Next')
  await click(page, 'Skip')
  await click(page, 'Skip')
  await click(page, await correctAnswer(page, 'kanji'))
  await click(page, 'See results')
  await expect(page.locator('.memoryReview')).toContainText('1 of 6')
  await expect(page.locator('.reviewRow').filter({ hasText: 'Skipped' })).toHaveCount(2)
  await expect(page.locator('.reviewRow').filter({ hasText: 'With help' })).toHaveCount(1)
  await page.screenshot({ path: info.outputPath('memory-retry.png'), fullPage: true })
  await click(page, 'Retry 5')
  await expect(page.locator('.sessionTop')).toContainText('1 of 5')
  expect(await correctAnswer(page, 'kanji')).toBe(first)
  await click(page, first)
  await expect(page.locator('.feedback .success')).toHaveText('Correct')
  await click(page, 'Finish')
  const profile = personal(await progress(page))
  const before = totals(personal(initial), 'Reading')
  expect(totals(profile, 'Reading').attempts).toBe(before.attempts + 5)
  expect(totals(profile, 'Reading').independent).toBe(before.independent + 2)
  expect(profile.find((r) => r.en === first)!.skills.Reading?.assisted).toBe(1)
})
