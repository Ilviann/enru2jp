import { test, expect, type Page, type TestInfo } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { starter, placement } from '../src/content'
import { identity, packSchema, parseData, type Item } from '../src/model'

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function start(page: Page) {
  await page.goto('./')
  await expect(page.getByText('Offline ready')).toBeVisible()
  await click(page, 'Skip assessment')
}
async function install(page: Page, pack: unknown) {
  await page.locator('input[type=file]').setInputFiles({
    name: 'fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  })
  await click(page, 'Install pack')
  await expect(page.getByText(/ installed\.$/)).toBeVisible()
}
async function screenshot(page: Page, info: TestInfo, name: string, width = 390, height = 844) {
  await page.setViewportSize({ width, height })
  await expect.poll(() => page.evaluate(() => document.body.scrollWidth)).toBe(width)
  await page.screenshot({ path: info.outputPath(name + '.png') })
}
async function download(page: Page, label: string) {
  const file = page.waitForEvent('download')
  await click(page, label)
  return JSON.parse(await readFile(await (await file).path(), 'utf8'))
}
async function open(page: Page, title: string) {
  await click(page, 'Library')
  await page.getByLabel('Search').fill(title)
  await page.locator('.list summary').first().click()
  await page
    .locator('.entryExercises')
    .getByRole('button', { name: new RegExp(title) })
    .click()
}
async function voice(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), {
        getVoices: () => [
          { lang: 'ja-JP', name: 'A', localService: true },
          { lang: 'ja-JP', name: 'B', localService: true },
        ],
        cancel: () => {},
        speak: (message: SpeechSynthesisUtterance) => {
          const body = document.body
          body.dataset.heard =
            (body.dataset.heard ?? '') +
            message.voice?.name +
            '/' +
            message.rate +
            '/' +
            message.text +
            '|'
          queueMicrotask(() => message.onend?.(new Event('end') as SpeechSynthesisEvent))
        },
      }),
    })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(public text: string) {}
      },
    })
  })
}

test('playing lines, choices and tiles does not submit, hint or change an answer', async ({
  page,
  context,
}, info) => {
  await voice(page)
  await start(page)
  await context.setOffline(true)
  await open(page, 'The key to the chest')
  await expect(page.getByRole('button', { name: /Play line:/ })).toHaveCount(4)
  await expect(page.getByRole('button', { name: /Play choice:/ })).toHaveCount(4)
  await screenshot(page, info, 'read-aloud', 390, 850)
  await screenshot(page, info, 'read-aloud-desktop', 1180, 920)
  await click(page, 'Play line: その鍵で青い箱を開けてください。')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /その鍵で青い箱を開けてください。\|$/)
  await click(page, 'Play question: 鍵はどこにありますか。')
  await click(page, 'Play choice: 青い箱の中')
  await expect(page.locator('body')).toHaveAttribute(
    'data-heard',
    /鍵はどこにありますか。\|A\/0.94\/青い箱の中\|$/,
  )
  await expect(page.locator('.hint,.retry,.feedback')).toHaveCount(0)
  await expect(page.locator('.answerChoice:enabled')).toHaveCount(4)
  await click(page, '赤い箱の中')
  await expect(page.locator('.success')).toHaveText('Correct')
  await click(page, 'Play answer: 赤い箱の中')
  await click(page, 'Finish')
  await open(page, 'The afternoon bus')
  await click(page, 'Play row: 空港、13:30、14:10')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /空港、13:30、14:10\|$/)
  await screenshot(page, info, 'spoken-table', 320, 740)
  await click(page, 'Finish')
  await open(page, 'A place to study')
  await click(page, 'Play question: 図書館、日本語を勉強します。')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /図書館、日本語を勉強します。\|$/)
  await expect(page.locator('.blank')).not.toContainText('で')
  await click(page, 'Play choice: を')
  await click(page, 'Finish')
  await click(page, 'Library')
  await page.getByLabel('Search').fill('駅はどこですか')
  await page.locator('.list summary').first().click()
  await page.locator('.expanded').getByRole('button', { name: 'Build in Japanese' }).click()
  await click(page, 'Play tile: 駅')
  await expect(page.getByRole('group', { name: 'Your sentence' })).toContainText('Choose 4')
  await click(page, '駅')
  await click(page, 'は')
  await click(page, 'Play your sentence: 駅は')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /駅は\|$/)
  await expect(page.getByRole('group', { name: 'Your sentence' })).toContainText('2 / 4')
  await screenshot(page, info, 'spoken-tiles', 360, 800)
  await click(page, 'Finish')
  await click(page, 'Data')
  const saved = parseData(await download(page, 'Export progress'))
  expect([...saved.values()].filter((i) => i.kind === 'word')).toHaveLength(1)
  expect([...saved.values()].find((i) => i.jp === '鍵')?.skills.Reading).toMatchObject({
    attempts: 1,
    independent: 1,
  })
})

test('Japanese choices and dictation in audio questions withhold extra speech until review', async ({
  page,
  context,
}, info) => {
  await voice(page)
  await start(page)
  await click(page, 'Library')
  const q = {
    prompt: 'どこですか。',
    answer: '駅',
    explanation: '駅 means station.',
    hint: 'Think of 電車.',
  }
  const exercise = {
    type: 'listening',
    title: 'Listening check',
    turns: [{ speaker: 'A', text: '駅です。' }],
    questions: [
      { ...q, distractors: ['公園', '銀行'] },
      { ...q, input: 'japanese', alternatives: ['えき'] },
    ],
  }
  await install(page, {
    format: 'japanese-pack/2',
    id: 'speech',
    version: 1,
    title: 'Audio test',
    items: [{ ...placement[3], exercises: [exercise] }],
  })
  await context.setOffline(true)
  await open(page, 'Listening check')
  await click(page, 'Play conversation')
  await click(page, 'Hint')
  await expect(page.locator('.audio')).toHaveCount(0)
  await expect(page.locator('.answerChoice')).toHaveCount(3)
  await click(page, '駅')
  await click(page, 'Play answer: 駅')
  await click(page, 'Next question')
  await page.getByLabel('Your answer').fill('eki')
  await expect(page.locator('.translit')).toContainText('えき')
  await expect(page.locator('.audio')).toHaveCount(0)
  await screenshot(page, info, 'dictation', 360, 800)
  await click(page, 'Play conversation')
  await click(page, 'Check answer')
  await expect(page.locator('.success')).toHaveText('Correct')
  await click(page, 'Play line: 駅です。')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /駅です。\|$/)
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Listening · 1/2 independent')).toBeVisible()
})

test('a mini-lesson can lead directly to an exercise without scoring a replay', async ({ page }) => {
  await voice(page)
  await start(page)
  await click(page, 'Library')
  await page.getByLabel('Search').fill('The key to the chest')
  await page.locator('.list summary').first().click()
  await click(page, 'Practice this')
  await click(page, 'Try it')
  await click(page, 'Play prompt: 鍵')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /かぎ\|$/)
  await click(page, 'Key')
  await click(page, 'Practice again')
  await expect(page.getByRole('heading', { name: 'The key to the chest' })).toBeVisible()
})

test('English listening answers allow Japanese hints, then typed Japanese stays private until review', async ({
  page,
  context,
}) => {
  await voice(page)
  await start(page)
  await context.setOffline(true)
  await open(page, 'Music at school')
  await click(page, 'Hint')
  await click(page, 'Play hint: 来ませんか。')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /来ませんか。\|$/)
  await click(page, 'Come and listen')
  await click(page, 'Next question')
  await click(page, 'Japanese')
  await page.getByLabel('Your answer').fill('三時')
  await click(page, 'Check answer')
  await expect(page.locator('.retry')).toBeVisible()
  await expect(page.locator('.audio')).toHaveCount(0)
  await click(page, 'Play conversation')
  await page.getByLabel('Your answer').fill('二時')
  await click(page, 'Check answer')
  await expect(page.locator('.success')).toHaveText('Correct with help')
  await click(page, 'Play answer: 二時')
  await expect(page.locator('body')).toHaveAttribute('data-heard', /二時\|$/)
  await expect(page.locator('.transcript')).toBeVisible()
})

test('leaving a conversation cancels playback and ignores a late completion callback', async ({
  page,
}) => {
  await voice(page)
  await start(page)
  await open(page, 'Music at school')
  await page.evaluate(() => {
    const body = document.body
    window.speechSynthesis.speak = (msg) => {
      body.dataset.heard = (body.dataset.heard ?? '') + msg.text + '|'
      window.addEventListener('late-end', () => msg.onend?.(new Event('end') as SpeechSynthesisEvent), {
        once: true,
      })
    }
    window.speechSynthesis.cancel = () => {
      body.dataset.stopped = 'yes'
    }
  })
  await click(page, 'Play conversation')
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible()
  const first = await page.locator('body').getAttribute('data-heard')
  expect(first).toContain('土曜日')
  await click(page, 'Finish')
  await expect(page.locator('body')).toHaveAttribute('data-stopped', 'yes')
  await page.evaluate(() => window.dispatchEvent(new Event('late-end')))
  expect(await page.locator('body').getAttribute('data-heard')).toEqual(first)
  await page.getByRole('button', { name: /Silent/ }).click()
  await open(page, 'The key to the chest')
  await expect(page.locator('.audio')).toHaveCount(0)
  await expect(page.locator('.answerChoice')).toHaveCount(4)
})

test('study and review contextual questions, passages and timetables offline', async ({
  page,
  context,
}, info) => {
  await start(page)
  await page.getByRole('button', { name: /Silent/ }).click()
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  await click(page, 'Library')
  await expect(page.getByRole('button', { name: 'Listen and answer' })).toBeDisabled()
  await expect(page.getByRole('region', { name: 'Quick practice' }).getByRole('button')).toHaveCount(8)
  await screenshot(page, info, 'library-new', 1280, 920)
  await screenshot(page, info, 'library-small', 320, 780)
  await click(page, 'Fill in the blank')
  await expect(page.locator('.blank')).toHaveCount(1)
  await click(page, 'Finish')
  await open(page, 'A place to study')
  await screenshot(page, info, 'cloze', 320, 700)
  await click(page, 'Hint')
  await expect(page.locator('.hint')).toContainText('particle')
  await click(page, 'で')
  await expect(page.locator('.blank')).toHaveText('で')
  await expect(page.locator('.feedback')).toContainText('Correct with help')
  await click(page, 'Finish')
  await open(page, 'Asking the way')
  await click(page, 'Show answer')
  await expect(page.locator('.feedback')).toContainText('Asked')
  await click(page, 'Finish')
  await open(page, 'The key to the chest')
  await expect(page.locator('.material rt').first()).toHaveText('へや')
  await expect(page.getByText('Show translation')).toHaveCount(0)
  await screenshot(page, info, 'passage-desktop', 1152, 890)
  await screenshot(page, info, 'passage-phone', 375, 812)
  await click(page, '青い箱の中')
  await expect(page.locator('.retry')).toContainText('Not quite')
  await click(page, '赤い箱の中')
  await expect(page.locator('.feedback')).toContainText('Correct with help')
  await expect(page.getByText('Show translation')).toHaveCount(0)
  await click(page, 'Next question')
  await expect(page.locator('.sessionTop')).toContainText('Question 2 of 2')
  await click(page, 'A map')
  await page.getByText('Show translation').click()
  await expect(page.locator('.feedback')).toContainText('There are red and blue boxes')
  await click(page, 'Finish')
  await open(page, 'The afternoon bus')
  await expect(page.getByRole('row')).toHaveCount(5)
  await screenshot(page, info, 'lookup', 320, 740)
  await click(page, '13:30')
  await expect(page.locator('.feedback')).toContainText('Correct')
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Data')
  const raw = await download(page, 'Export progress')
  const p = parseData(raw)
  const scores = (jp: string) => [...p.values()].find((s) => s.jp === jp)!.skills
  expect(scores('公園で遊びます').Grammar?.assisted).toBe(1)
  expect(scores('聞く').Reading?.independent).toBe(0)
  expect(scores('鍵').Reading).toMatchObject({ attempts: 2, independent: 1, assisted: 1 })
  expect(scores('バス').Reading?.attempts).toBe(1)
  expect(JSON.stringify(raw)).not.toMatch(
    /The afternoon bus|青い箱|passage|exercises|level|N5|recordings/,
  )
})

test('multi-speaker listening uses the chosen speed, holds the transcript, and tracks Listening', async ({
  page,
  context,
}, info) => {
  await voice(page)
  await start(page)
  await context.setOffline(true)
  await open(page, 'At the ticket window')
  await expect(page.locator('body')).not.toContainText('京都まで')
  await page.getByLabel('Playback speed').selectOption('0.85')
  await click(page, 'Play conversation')
  await expect(page.locator('body')).toHaveAttribute(
    'data-heard',
    /A\/0.85\/すみません。京都.*B\/0.85\/大人.*A\/0.85\/いいえ.*B\/0.85\/はい/,
  )
  await screenshot(page, info, 'listen', 320, 720)
  await click(page, 'One adult and one child')
  await expect(page.getByLabel('Playback speed')).toHaveValue('0.85')
  await expect(page.locator('body')).not.toContainText('京都まで')
  await click(page, 'Next question')
  await expect(page.getByLabel('Playback speed')).toHaveValue('0.85')
  await expect(page.locator('.audio')).toHaveCount(0)
  await click(page, '1,500円')
  await expect(page.locator('.transcript')).toContainText('京都まで')
  await expect(page.locator('.transcript dt')).toHaveCount(4)
  await page.locator('.feedback').scrollIntoViewIfNeeded()
  await screenshot(page, info, 'transcript')
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Listening · 2/2 independent')).toBeVisible()
  await page.locator('.levelSummary summary').click()
  await expect(page.locator('.levelSummary')).toContainText('1 of 1533 practiced')
  await page.locator('.levelSummary').scrollIntoViewIfNeeded()
  await screenshot(page, info, 'level-summary')
})

test('target selection and level filtering are independent and persist offline', async ({
  page,
  context,
}, info) => {
  await start(page)
  await click(page, 'Library')
  const testCard = { ...placement[3], note: 'Different edition of the same word.', optionCount: 3 }
  const fixture = {
    format: 'japanese-pack/2',
    id: 'sandbox',
    title: 'Test level',
    level: 'N4',
    version: 1,
    items: [testCard],
  }
  await install(page, fixture)
  await expect(page.getByLabel('Filter by level')).toHaveValue('')
  await page.getByLabel('Filter by level').selectOption('N5')
  await page.getByLabel('Search').fill(placement[3].jp)
  await page.locator('.list summary').first().click()
  await expect(page.locator('.expanded')).toContainText(placement[3].note)
  await page.getByLabel('Filter by level').selectOption('N4')
  await expect(page.locator('.list summary')).toHaveCount(1)
  await page.locator('.list summary').click()
  await click(page, 'Practice this')
  await expect(page.locator('.detail')).toContainText(testCard.note)
  await click(page, 'Try it')
  await expect(page.locator('.choices button')).toHaveCount(3)
  await click(page, 'Finish')
  await click(page, 'Options')
  await expect(page.getByLabel('JLPT target')).toHaveValue('N5')
  await click(page, 'Study')
  await click(page, 'Start practice')
  await expect(page.locator('.detail')).not.toContainText(testCard.note)
  await click(page, 'Skip')
  await expect(page.locator('.detail')).not.toContainText(testCard.note)
  await click(page, 'Finish')
  await click(page, 'Options')
  await page.getByLabel('JLPT target').selectOption('N4')
  await expect(page.locator('#targetHelp')).toContainText('N4')
  await screenshot(page, info, 'target-settings')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Target · N4' })).toBeVisible()
  await click(page, 'Start practice')
  await click(page, 'Skip')
  await expect(page.locator('.detail')).toContainText(testCard.note)
  await click(page, 'Finish')
  await click(page, 'Library')
  expect(await download(page, 'Export Test level')).toEqual(JSON.parse(JSON.stringify(fixture)))
})

test('removal and clearing require separate warnings, cancel safely, and support local backups', async ({
  page,
  context,
}, info) => {
  await start(page)
  await open(page, 'The afternoon bus')
  await click(page, '13:30')
  await click(page, 'Finish')
  await click(page, 'Library')
  const fixture = {
    format: 'japanese-pack/1',
    id: 'test',
    title: 'Offline test',
    version: 1,
    items: [placement[3]],
  }
  await install(page, fixture)
  await context.setOffline(true)
  await expect(page.getByRole('button', { name: 'Remove Japanese foundations' })).toHaveCount(0)
  await click(page, 'Remove Offline test')
  const warning = page.getByRole('alertdialog')
  await expect(warning).toContainText('history stays')
  await expect(warning).toContainText('Drive')
  await expect(warning.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await screenshot(page, info, 'remove-pack', 320, 660)
  await page.keyboard.press('Escape')
  await expect(warning).toHaveCount(0)
  await click(page, 'Remove Offline test')
  const backup = await download(page, 'Save pack first')
  expect(backup).toEqual(JSON.parse(JSON.stringify(fixture)))
  await click(page, 'Confirm removal')
  await expect(page.getByRole('status')).toContainText('Progress kept')
  await page.reload()
  await click(page, 'Library')
  await expect(page.locator('.pack')).toHaveCount(1)
  await install(page, backup)
  await click(page, 'Data')
  await click(page, 'Clear progress')
  await expect(warning).toContainText('permanently deletes')
  await expect(warning).toContainText('placement')
  await screenshot(page, info, 'clear-progress', 390, 770)
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await click(page, 'Clear progress')
  const progress = await download(page, 'Save progress first')
  const bus = starter.items.find((i) => i.jp === 'バス')!
  expect(parseData(progress).get(identity(bus))?.skills.Reading?.independent).toBe(1)
  await click(page, 'Confirm clear progress')
  await expect(page.getByRole('status')).toContainText('Local progress cleared')
  await expect(page.getByRole('button', { name: 'Export progress' })).toBeDisabled()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Start assessment' })).toBeVisible()
  await click(page, 'Library')
  await expect(page.locator('.pack')).toHaveCount(2)
  await click(page, 'Data')
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(progress)),
  })
  await click(page, 'Import')
  await expect(page.getByRole('status')).toContainText('Progress merged')
  await click(page, 'Progress')
  await expect(page.getByText('Reading · 1/1 independent')).toBeVisible()
})

// A short silent PCM clip exercises actual offline media playback without speech synthesis.
function wav() {
  const data = Buffer.alloc(8044, 128)
  data.write('RIFF')
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(1, 22)
  data.writeUInt32LE(8000, 24)
  data.writeUInt32LE(8000, 28)
  data.writeUInt16LE(1, 32)
  data.writeUInt16LE(8, 34)
  data.write('data', 36)
  data.writeUInt32LE(8000, 40)
  return 'data:audio/wav;base64,' + data.toString('base64')
}
test('a self-contained recording works offline without a Japanese device voice', async ({
  page,
  context,
}) => {
  await page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }))
  await start(page)
  await click(page, 'Library')
  const card: Item = starter.items.find((i) => i.jp === '歌' && i.kind === 'word')!
  const fixture = packSchema.parse({
    format: 'japanese-pack/2',
    id: 'sound',
    title: 'Recorded audio',
    version: 1,
    items: [
      { ...card, exercises: [{ ...card.exercises![0], recording: 'song', title: 'Test recording' }] },
    ],
    recordings: { song: wav() },
  })
  await install(page, fixture)
  await context.setOffline(true)
  await page.reload()
  await open(page, 'Test recording')
  await click(page, 'Play conversation')
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play conversation' })).toBeEnabled()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await click(page, 'Finish')
  await click(page, 'Library')
  expect(await download(page, 'Export Recorded audio')).toEqual(JSON.parse(JSON.stringify(fixture)))
})
