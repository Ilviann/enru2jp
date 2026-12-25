import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import manifest from '../package.json' with { type: 'json' }
import { starter } from '../src/content'
import { exportData, record, type Profile } from '../src/model'

const { version } = manifest
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const clickInCard = (p: Page, name: string) =>
  p.locator('.expanded').getByRole('button', { name, exact: true }).click()
const go = async (p: Page) => {
  await p.goto('./')
  await expect(p.getByText('Offline ready')).toBeVisible()
  await expect(p.locator('.top .status .version')).toHaveText('v' + version)
  await p.evaluate(() => document.fonts.ready)
}
async function checkPhoneActions(page: Page) {
  const actions = page.locator('.feedback .actions')
  await expect(actions).toBeVisible()
  await expect
    .poll(async () => {
      const buttons = (await actions.boundingBox())!
      const nav = (await page.getByRole('navigation').boundingBox())!
      return buttons.y >= 0 && buttons.y + buttons.height < nav.y
    })
    .toBe(true)
}
test('phone, tablet and desktop layouts', async ({ page }, info) => {
  await go(page)
  for (const width of [390, 320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 980 })
    await page.screenshot({ path: info.outputPath(width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  await click(page, 'Start assessment')
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await page.screenshot({ path: info.outputPath('study.png'), fullPage: true })
})
test('example rotation and completed lesson actions on phones and desktop', async ({
  page,
  context,
}, info) => {
  await go(page)
  await page.getByRole('button', { name: /Silent/ }).click()
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await click(page, 'Start practice')
  const examples = page.locator('.example')
  await expect(examples).toHaveCount(2)
  await expect(page.locator('.audio')).toHaveCount(0)
  await expect(examples.first()).toContainText('I can see a mountain.')
  const alternative = examples.nth(1).locator('span')
  const before = await alternative.innerText()
  await examples.first().getByRole('button', { name: 'Hide reading for 山' }).click()
  await expect(alternative).toHaveText(before)
  await click(page, 'Another example')
  await expect(alternative).not.toHaveText(before)
  await expect(examples.first().getByRole('button', { name: 'Show reading for 山' })).toBeVisible()
  await expect(page.locator('.sessionTop')).toContainText('Finish')
  await page.screenshot({ path: info.outputPath('mountain.png'), fullPage: true })
  await click(page, 'Try it')
  await expect(examples).toHaveCount(0)
  await click(page, 'Mountain')
  await expect(page.locator('.feedback .example')).toHaveCount(2)
  await expect(page.locator('.sessionTop')).not.toContainText('Finish')
  const finish = page.getByRole('button', { name: 'Finish', exact: true })
  const again = page.getByRole('button', { name: 'Practice again' })
  await checkPhoneActions(page)
  for (const width of [390, 320, 1280]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 980 })
    const left = (await finish.boundingBox())!
    const right = (await again.boundingBox())!
    expect(left.y).toBeCloseTo(right.y)
    expect(left.x + left.width).toBeLessThan(right.x)
    expect(right.x + right.width).toBeLessThan(width)
    await page
      .locator('.feedback')
      .evaluate((node) => node.scrollIntoView({ block: 'end', behavior: 'instant' }))
    await page.screenshot({ path: info.outputPath('feedback-' + width + '.png') })
  }
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Reading · 1/1 independent')).toBeVisible()
})
test('familiar words and sentence patterns unlock an extra example in Library and practice', async ({
  page,
}, info) => {
  await go(page)
  let profile: Profile = new Map()
  for (const jp of ['出口', '出口', '駅はどこですか', '宝箱はどこですか']) {
    const item = starter.items.find((i) => i.jp === jp)!
    profile = record(profile, item, item.pattern ? 'Grammar' : 'Reading', 'independent')
  }
  await click(page, 'Data')
  await page.locator('input[type=file]').setInputFiles({
    name: 'progress.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exportData(profile))),
  })
  await click(page, 'Import')
  await expect(page.getByText('Progress merged.')).toBeVisible()
  await click(page, 'Library')
  await page.getByLabel('Search').fill('駅')
  await page.locator('summary').first().click()
  const advanced = page.getByText('Where is the station exit?', { exact: true })
  await expect(advanced).toBeVisible()
  await click(page, 'Practice this')
  await expect(page.locator('.example')).toHaveCount(3)
  await expect(advanced).toBeVisible()
  await click(page, 'Another example')
  await expect(advanced).toBeVisible()
  await click(page, 'Try it')
  await expect(advanced).toHaveCount(0)
  await click(page, 'Station')
  await expect(advanced).toBeVisible()
  await expect(page.locator('.feedback .actions')).toContainText('Finish')
  await checkPhoneActions(page)
  await page.screenshot({ path: info.outputPath('station.png') })
  await click(page, 'Practice again')
  await click(page, 'Show answer')
  await expect(page.locator('.feedback .actions')).toContainText('Next')
  await click(page, 'Finish')
  await expect(page.getByRole('button', { name: 'Start practice' })).toBeVisible()
})
test('practice and resume offline', async ({ page, context }, info) => {
  await go(page)
  await page.getByRole('button', { name: /Silent/ }).click()
  await click(page, 'Start assessment')
  await click(page, 'ki')
  await click(page, 'Next')
  await context.setOffline(true)
  const response = await page.reload()
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.getByText('Offline', { exact: true })).toBeVisible()
  await expect(page.locator('.top .status .version')).toHaveText('v' + version)
  await click(page, 'Continue')
  for (const ans of ['shi', 'Tree', 'Station', 'Music', 'Water, please']) {
    await click(page, ans)
    await expect(page.locator('.feedback .example')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    await click(page, ans === 'Water, please' ? 'See results' : 'Next')
  }
  await expect(page.getByText('100%')).toBeVisible()
  await page.screenshot({ path: info.outputPath('placed.png'), fullPage: true })
  await click(page, 'Start practice')
  await click(page, 'Try it')
  await click(page, 'Mountain')
  await click(page, 'Practice again')
  await page.getByLabel('Your answer').fill('yama')
  await click(page, 'Check answer')
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Recall · 1/1 independent')).toBeVisible()
  await page.screenshot({ path: info.outputPath('progress.png'), fullPage: true })
})
test('progress, report and pack files', async ({ page }, info) => {
  await go(page)
  await click(page, 'Library')
  await page.getByLabel('Search').fill('駅')
  await page.locator('summary').first().click()
  await click(page, 'Practice this')
  await click(page, 'Try it')
  await click(page, 'Station')
  await click(page, 'Finish')
  await click(page, 'Data')
  const download = page.waitForEvent('download')
  await click(page, 'Export progress')
  const path = await (await download).path()
  await page.locator('input[type=file]').setInputFiles(path)
  await click(page, 'Merge')
  await expect(page.getByText('Progress merged.')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(path)
  await click(page, 'Replace')
  await click(page, 'Confirm replacement')
  await click(page, 'Preview report')
  await expect(page.locator('pre')).toContainText('駅 (Station)')
  await page.screenshot({ path: info.outputPath('files.png'), fullPage: true })
  await click(page, 'Library')
  const pack = {
    ...starter,
    id: 'extra',
    items: [{ ...starter.items[0], jp: '本', kana: 'ほん', en: 'Book volume' }],
    title: 'New content',
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'extra.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  })
  await click(page, 'Install pack')
  await expect(page.getByText('New content installed.')).toBeVisible()
  await page.reload()
  await click(page, 'Library')
  await page.getByLabel('Search').fill('Book volume')
  const imported = page.locator('summary').filter({ hasText: 'Book volume' })
  await expect(imported.getByText('本', { exact: true })).toBeVisible()
})

test('a cached tab offers an updated importer without interrupting practice', async ({
  page,
  context,
}) => {
  await go(page)
  await click(page, 'Skip assessment')
  await click(page, 'Start practice')
  await click(page, 'Try it')
  await click(page, 'Mountain')
  await click(page, 'Practice again')
  await page.getByLabel('Your answer').fill('yama')
  const other = await context.newPage()
  await go(other)
  // A different worker URL triggers an install under the current scope.
  await other.evaluate(() => navigator.serviceWorker.register('./sw.js?update').then(() => true))
  const reload = page.getByRole('button', { name: 'Reload to update' })
  await expect(reload).toBeVisible()
  await expect(page.locator('.top .status .version')).toHaveText('v' + version)
  await page.setViewportSize({ width: 320, height: 700 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320)
  await expect(page.getByLabel('Your answer')).toHaveValue('yama')
  await click(page, 'Check answer')
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await reload.click()
  await click(page, 'Progress')
  await expect(page.getByText('Recall · 1/1 independent')).toBeVisible()
})

test('pack import pinpoints an invalid example and accepts a corrected update offline', async ({
  page,
  context,
}) => {
  await go(page)
  await click(page, 'Library')
  const input = page.locator('input[type=file]')
  const upload = (version: number, examples?: unknown[]) =>
    input.setInputFiles({
      name: 'travel.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({
          ...starter,
          title: 'Travel',
          id: 'travel',
          version,
          items: [{ ...starter.items[0], examples }],
        }),
      ),
    })
  await upload(1)
  await click(page, 'Install pack')
  await expect(page.getByText('Travel installed.')).toBeVisible()
  await upload(2, [{ example: '山です。', translation: 'It’s a mountain.', readings: [] }])
  await expect(page.getByRole('alert')).toContainText('items → 1 → examples → 1')
  await expect(page.getByRole('alert')).toContainText('Give a reading')
  await expect(page.getByRole('button', { name: 'Install pack' })).toHaveCount(0)
  await upload(2, [{ example: '山です。', translation: 'It’s a mountain.', futureField: true }])
  await expect(page.getByRole('alert')).toContainText('Unsupported field “futureField”')
  await context.setOffline(true)
  await upload(2, starter.items[0].examples)
  await expect(page.getByText(/This updates the existing pack/)).toBeVisible()
  await click(page, 'Install pack')
  await expect(page.getByText('Travel installed.')).toBeVisible()
  await page.reload()
  await click(page, 'Library')
  await expect(page.getByText('1 entry · v2')).toBeVisible()
  await page.getByLabel('Search').fill('Mountain')
  await page.locator('summary').first().click()
  await click(page, 'Another example')
})

test('Start practice introduces imported material offline while the starter is unfinished', async ({
  page,
  context,
}) => {
  await go(page)
  await page.getByRole('button', { name: /Silent/ }).click()
  await click(page, 'Skip assessment')
  await click(page, 'Start practice')
  await click(page, 'Try it')
  await click(page, 'Mountain')
  await click(page, 'Practice again')
  await page.getByLabel('Your answer').fill('yama')
  await click(page, 'Check answer')
  await click(page, 'Finish')
  await click(page, 'Library')
  const pack = {
    format: 'japanese-pack/1',
    id: 'outside',
    title: 'At the shop',
    version: 1,
    items: [
      {
        kind: 'word',
        jp: 'これ',
        kana: 'これ',
        en: 'This one',
        domain: 'Everyday life',
        theme: 'Objects',
        note: 'Point to something near you.',
        example: 'これはパンです。',
        translation: 'This is bread.',
      },
    ],
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'outside.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(pack)),
  })
  await click(page, 'Install pack')
  await expect(page.getByText('At the shop installed.')).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await click(page, 'Start practice')
  await expect(page.getByText('これ', { exact: true })).toBeVisible()
  await click(page, 'Try it')
  await click(page, 'This one')
  await click(page, 'Finish')
  await click(page, 'Start practice')
  await expect(page.getByText('あ', { exact: true })).toBeVisible()
})

async function simulatedVoice(page: Page) {
  // Headless Edge has no Japanese voice. Stub only the device speech API.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), {
        getVoices: () => [{ lang: 'ja-JP', localService: true }],
        cancel: () => {},
        speak: (m: SpeechSynthesisUtterance) => {
          document.body.dataset.said = m.text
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

test('hint, self-rating, dictation and Japanese playback', async ({ page }) => {
  await simulatedVoice(page)
  await go(page)
  await click(page, 'Skip assessment')
  await click(page, 'Start practice')
  await click(page, 'Play Japanese audio')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'やま')
  await click(page, 'Try it')
  await click(page, 'Hint')
  await click(page, 'Mountain')
  await expect(page.getByText('Correct with help')).toBeVisible()
  await click(page, 'Practice again')
  await click(page, 'Japanese')
  await page.getByLabel('Your answer').fill('山')
  await click(page, 'Play your answer: 山')
  await expect(page.locator('body')).toHaveAttribute('data-said', '山')
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveValue('山')
  await expect(page.locator('.feedback')).toHaveCount(0)
  await click(page, 'Check answer')
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Start practice')
  await click(page, 'Play slowly')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'やま')
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await click(page, 'Mountain')
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Start practice')
  await click(page, 'Skip')
  await click(page, 'Finish')
  await click(page, 'Library')
  await page.getByLabel('Search').fill('Water, please')
  await page.locator('summary').first().click()
  await click(page, 'Practice this')
  await click(page, 'Try it')
  await click(page, 'Water, please')
  await click(page, 'Practice again')
  for (const name of ['水', 'を', 'ください']) await click(page, name)
  await click(page, 'Check answer')
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Start practice')
  await page.getByLabel('Your answer').fill('wrong automatic transcription')
  await click(page, 'Reveal answer')
  await click(page, 'Got it')
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Speaking · 1/1 independent')).toBeVisible()
})

async function openCard(page: Page, jp: string, type?: string) {
  await click(page, 'Library')
  if (type) await page.getByLabel('Filter by type').selectOption(type)
  await page.getByLabel('Search').fill(jp)
  await page.locator('summary').getByText(jp, { exact: true }).first().click()
}

test('each example speaks just the current sentence, including after a shuffle and offline', async ({
  page,
  context,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  let profile: Profile = new Map()
  for (const jp of ['出口', '出口', '駅はどこですか', '宝箱はどこですか']) {
    const item = starter.items.find((i) => i.jp === jp)!
    profile = record(profile, item, item.pattern ? 'Grammar' : 'Reading', 'independent')
  }
  await click(page, 'Data')
  await page.locator('input[type=file]').setInputFiles({
    name: 'known.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exportData(profile))),
  })
  await click(page, 'Import')
  await expect(page.getByText('Progress merged.')).toBeVisible()
  await context.setOffline(true)
  await openCard(page, '駅', 'word')
  const audio = page.getByRole('button', { name: /^Play sentence/ })
  await expect(audio).toHaveCount(3)
  await audio.first().click()
  await expect(page.locator('body')).toHaveAttribute('data-said', '駅はどこですか。')
  await audio.last().click()
  await expect(page.locator('body')).toHaveAttribute('data-said', '駅の出口はどこですか。')
  await audio.nth(1).click()
  const before = await page.locator('body').getAttribute('data-said')
  await click(page, 'Another example')
  await audio.nth(1).click()
  const after = await page.locator('body').getAttribute('data-said')
  expect(after).not.toEqual(before)
  expect(starter.items.find((i) => i.jp === '駅')!.examples!.map((e) => e.example)).toContain(after)
  await click(page, 'Practice this')
  await expect(audio).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('sentence-audio.png'), fullPage: true })
  await click(page, 'Try it')
  await expect(audio).toHaveCount(0)
  await click(page, 'Station')
  await expect(audio).toHaveCount(3)
  await audio.last().click()
  await expect(page.locator('body')).toHaveAttribute('data-said', '駅の出口はどこですか。')
  await click(page, 'Finish')
  await page.getByRole('button', { name: /Silent/ }).click()
  await openCard(page, '駅', 'word')
  await expect(page.locator('.examples')).toBeVisible()
  await expect(page.locator('.audio')).toHaveCount(0)
})

test('sentence building uses only the required tiles, supports both languages and scores retries', async ({
  page,
  context,
}, info) => {
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  const target = page.getByRole('group', { name: 'Your sentence' })
  const bank = page.getByRole('group', { name: 'Available tiles' })
  const submit = page.getByRole('button', { name: 'Check answer' })
  const pick = (name: string) =>
    bank.getByRole('button', { name, exact: true, disabled: false }).first().click()
  await openCard(page, '駅はどこですか', 'construction')
  await clickInCard(page, 'Build in Japanese')
  await expect(bank.getByRole('button')).toHaveCount(8)
  const answer = ['駅', 'は', 'どこ', 'ですか']
  const all = await bank.getByRole('button').allTextContents()
  const extra = all.find((s) => !answer.includes(s))!
  await pick(extra)
  await target.getByRole('button', { name: extra, exact: true }).click()
  await expect(submit).toBeDisabled()
  await pick(extra)
  await click(page, 'Clear words')
  await expect(target.getByRole('button')).toHaveCount(0)
  for (const name of [...answer.slice(0, 3), extra]) await pick(name)
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(page.locator('.retry')).toBeVisible()
  await expect(target.getByRole('button')).toHaveCount(0)
  for (const name of answer) await pick(name)
  await submit.click()
  await expect(page.getByText('Correct with help')).toBeVisible()
  await click(page, 'Finish')
  await openCard(page, '駅はどこですか')
  await click(page, 'Practice this')
  await click(page, 'Try it')
  await click(page, 'Where is the station?')
  await click(page, 'Practice again')
  await expect(page.getByRole('heading', { name: 'Build the sentence in English' })).toBeVisible()
  await expect(bank.getByRole('button')).toHaveCount(8)
  await page.screenshot({ path: info.outputPath('english-tiles.png'), fullPage: true })
  for (const name of ['Where', 'is', 'the', 'station']) await pick(name)
  await submit.click()
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await click(page, 'Finish')
  await openCard(page, '海と山とどちらが好きですか')
  await clickInCard(page, 'Build in Japanese')
  for (const name of ['海', 'と', '山', 'と', 'どちら', 'が', '好きですか']) await pick(name)
  const nav = page.getByRole('navigation')
  await expect
    .poll(async () => {
      const box = (await submit.boundingBox())!
      return box.y + box.height < (await nav.boundingBox())!.y
    })
    .toBe(true)
  await page.screenshot({ path: info.outputPath('repeated-tiles.png') })
  await submit.click()
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await click(page, 'Progress')
  await expect(page.getByText('Grammar · 1/2 independent')).toBeVisible()
})

test('a short phone screen follows hints and retries above a long tile bank', async ({ page }, info) => {
  await go(page)
  await click(page, 'Skip assessment')
  await page.setViewportSize({ width: 320, height: 540 })
  await openCard(page, '海と山とどちらが好きですか')
  await clickInCard(page, 'Build in English')
  await click(page, 'Hint')
  await expect(page.locator('.hint')).toBeInViewport({ ratio: 1 })
  const bank = page.getByRole('group', { name: 'Available tiles' })
  const words = ['Which', 'do', 'you', 'prefer', 'the', 'sea', 'or', 'the', 'mountains']
  for (const word of words.reverse()) {
    await bank.getByRole('button', { name: word, exact: true, disabled: false }).first().click()
  }
  await click(page, 'Check answer')
  await expect(page.locator('.retry')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('group', { name: 'Your sentence' })).toContainText('Choose 9 tiles')
  await page.screenshot({ path: info.outputPath('small-screen-retry.png') })
  await click(page, 'Show answer')
  await expect(page.locator('.feedback')).toContainText('Let’s review')
  await checkPhoneActions(page)
})

test('dialogue gives a situation, six replies and a translated exchange after answering', async ({
  page,
  context,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await openCard(page, 'お帰りなさい。', 'dialogue')
  await click(page, 'Practice dialogue')
  await expect(page.getByRole('heading', { name: 'Which reply fits?' })).toBeVisible()
  await expect(page.locator('.dialogue')).toContainText('home')
  await expect(page.locator('.dialogue')).not.toContainText('I’m home.')
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await click(page, 'Play sentence: ただいま。')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'ただいま。')
  await click(page, 'Play choice: 行ってきます。')
  await expect(page.locator('body')).toHaveAttribute('data-said', '行ってきます。')
  await expect(page.locator('.choices .answerChoice:enabled')).toHaveCount(6)
  await expect(page.locator('.feedback,.hint,.retry')).toHaveCount(0)
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await page.screenshot({ path: info.outputPath('dialogue-' + width + '.png'), fullPage: true })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
  }
  await click(page, '行ってきます。')
  await expect(page.getByRole('button', { name: '行ってきます。', exact: true })).toBeDisabled()
  await click(page, 'お帰りなさい。')
  await expect(page.getByText('Correct with help')).toBeVisible()
  await expect(page.locator('.dialogue')).toContainText('I’m home.')
  await expect(page.locator('.feedback')).toContainText('Welcome home.')
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Progress')
  await expect(page.getByText('Reading · 0/1 independent')).toBeVisible()
})

test('the full starter and quick practice are available after an offline reload', async ({
  page,
  context,
}, info) => {
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  await click(page, 'Library')
  await expect(page.locator('.pack')).toContainText('JLPT N5')
  await expect(page.locator('.pack')).toContainText(starter.items.length + ' entries · v4')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width)
    await page.screenshot({ path: info.outputPath('library-' + width + '.png') })
  }
  await page.setViewportSize({ width: 320, height: 740 })
  const filters = page.getByLabel('Filter by type')
  for (const [type, count] of [
    ['word', 900],
    ['kanji', 180],
    ['kana', 250],
    ['construction', 159],
    ['dialogue', 40],
  ] as const) {
    await filters.selectOption(type)
    await expect(page.getByRole('heading', { name: /Browse entries/ })).toContainText(String(count))
  }
  const quick = page.getByRole('region', { name: 'Quick practice' })
  for (const [button, lang] of [
    ['Dialogue quiz', ''],
    ['Build in Japanese', 'ja'],
    ['Build in English', 'en'],
  ]) {
    await quick.getByRole('button', { name: button, exact: true }).click()
    if (lang) {
      const available = page.getByRole('group', { name: 'Available tiles' })
      await expect(available).toHaveAttribute('lang', lang)
      const required = Number(
        (await page.getByRole('group', { name: 'Your sentence' }).innerText()).match(/\d+/)?.[0],
      )
      expect(await available.getByRole('button').count()).toBeGreaterThanOrEqual(2 * required)
    } else {
      await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
      await expect(
        page.getByRole('heading', { name: /Which reply fits|What would you say next/ }),
      ).toBeVisible()
    }
    await expect(page.locator('.detail')).toHaveCount(0)
    await click(page, 'Finish')
    await click(page, 'Library')
  }
  await filters.selectOption('word')
  await page.getByLabel('Search').fill('昼御飯')
  await expect(page.locator('summary').first()).toContainText('昼ご飯')
  await filters.selectOption('')
  await page.getByLabel('Search').fill('駅')
  await page
    .getByRole('heading', { name: /Browse entries/ })
    .evaluate((el) => el.scrollIntoView({ block: 'start' }))
  const stationCards = page.locator('summary').filter({ has: page.getByText('駅', { exact: true }) })
  await expect(stationCards).toHaveCount(2)
  await expect(stationCards.getByText('Kanji', { exact: true })).toBeVisible()
  await page.screenshot({ path: info.outputPath('mobile-search.png') })
  await filters.selectOption('kanji')
  await page.getByLabel('Search').fill('学')
  await page.locator('summary').getByText('学', { exact: true }).click()
  await expect(page.locator('.expanded .jp rt')).toHaveText('がく')
  await expect(page.locator('.expanded .example')).toHaveCount(2)
  await filters.selectOption('construction')
  await page.getByLabel('Search').fill('N の中で A が一番')
  const row = page.locator('summary').filter({ hasText: '果物の中で桃が一番好きです' })
  await row.click()
  await clickInCard(page, 'Build in English')
  const prompt = page.locator('.exercise .jp')
  await expect(prompt.locator('rt')).toHaveText(['くだもの', 'なか', 'もも', 'いちばんす'])
  const exercise = page.locator('.exercise')
  expect(await exercise.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  expect(await prompt.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await page.screenshot({ path: info.outputPath('long-prompt.png') })
  await click(page, 'Show answer')
  await expect(page.locator('.feedback')).toContainText('Of all fruits I like peaches best')
  await checkPhoneActions(page)
  await click(page, 'Finish')
  await click(page, 'Library')
  const result = page.waitForEvent('download')
  await click(page, 'Export Japanese foundations')
  const file = await result
  expect(file.suggestedFilename()).toBe('foundations.json')
  const downloaded = JSON.parse(await readFile(await file.path(), 'utf8'))
  expect(downloaded).toEqual(JSON.parse(JSON.stringify(starter)))
})

test('dialogue packs import offline, show six options and record a missed reply', async ({
  page,
  context,
}, info) => {
  await go(page)
  await page.getByRole('button', { name: /Silent/ }).click()
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await click(page, 'Library')
  const sample = starter.items.find((i) => i.dialogue)!
  const item = {
    ...sample,
    jp: 'また来週。',
    kana: 'またらいしゅう。',
    en: 'See you next week.',
    note: 'Use また to say you will meet again.',
    example: 'また来週会いましょう。',
    translation: 'Let’s meet again next week.',
    readings: ['らいしゅうあ'],
    dialogue: {
      situation: 'You will meet again next week.',
      example: 'じゃあ、また。',
      translation: 'Well then, see you.',
      choices: [
        'いただきます。',
        'ごちそうさま。',
        'どういたしまして。',
        'お帰りなさい。',
        'ただいま。',
      ],
    },
  }
  const upload = (question: unknown) =>
    page.locator('input[type=file]').setInputFiles({
      name: 'meet.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ ...starter, id: 'meet', title: 'Meeting again', items: [question] }),
      ),
    })
  await upload({ ...item, dialogue: { ...item.dialogue, choices: item.dialogue.choices.slice(0, 4) } })
  await expect(page.getByRole('alert')).toContainText('dialogue → choices')
  await upload(item)
  await click(page, 'Install pack')
  await expect(page.getByText('Meeting again installed.')).toBeVisible()
  await page.reload()
  await click(page, 'Start practice')
  // An import that shares the first turn can follow the first bundled card.
  if ((await page.locator('.detail .dialogue').count()) === 0) await click(page, 'Skip')
  await expect(page.locator('.detail .dialogue')).toContainText('You will meet again next week.')
  await click(page, 'Try it')
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await expect(page.locator('.audio')).toHaveCount(0)
  await click(page, 'いただきます。')
  await expect(page.locator('.dialogue')).toContainText('Well then, see you.')
  await page.screenshot({ path: info.outputPath('dialogue-hint.png') })
  await click(page, 'ただいま。')
  await expect(page.locator('.feedback')).toContainText('また来週。')
  await expect(page.locator('.feedback')).toContainText('Let’s review')
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Reading · 0/1 independent')).toBeVisible()
})

test('a continuation asks for the next line by the same speaker', async ({ page, context }, info) => {
  await simulatedVoice(page)
  await go(page)
  await click(page, 'Skip assessment')
  await context.setOffline(true)
  await page.setViewportSize({ width: 320, height: 740 })
  const reply = 'おいしい晩ご飯をありがとうございました。'
  await openCard(page, reply, 'dialogue')
  await click(page, 'Practice dialogue')
  await expect(page.getByRole('heading', { name: 'What would you say next?' })).toBeVisible()
  await expect(page.locator('.choices .answerChoice')).toHaveCount(6)
  await expect(page.locator('.choices').getByText(reply, { exact: true })).toBeVisible()
  expect(await page.locator('.exercise').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await click(page, 'Play sentence: もう帰ります。')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'もう帰ります。')
  await page.screenshot({ path: info.outputPath('continuation.png') })
  await click(page, reply)
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
  await expect(page.locator('.feedback')).toContainText('Thank you for the delicious dinner.')
  await checkPhoneActions(page)
  await click(page, 'Finish')
  await click(page, 'Progress')
  await expect(page.getByText('Reading · 1/1 independent')).toBeVisible()
})

test('a long legacy sentence can wrap, play its example and build in English offline', async ({
  page,
  context,
}, info) => {
  await simulatedVoice(page)
  await go(page)
  await click(page, 'Skip assessment')
  await page.setViewportSize({ width: 320, height: 740 })
  await context.setOffline(true)
  await click(page, 'Library')
  const legacy = {
    kind: 'construction',
    domain: 'Travel',
    theme: 'Plans',
    jp: '明日の朝は駅の前で友達に会います',
    kana: 'あしたのあさはえきのまえでともだちにあいます',
    en: 'I’ll meet a friend in front of the station tomorrow morning.',
    parts: ['明日', 'の', '朝', 'は', '駅', 'の', '前', 'で', '友達', 'に', '会います'],
    choices: ['I’m going home.', 'I study here.', 'Where is the station?'],
    note: 'Use で to show where you are meeting.',
    example: '午後に公園で会います。',
    translation: 'We’ll meet in the park this afternoon.',
  }
  await page.locator('input[type=file]').setInputFiles({
    name: 'legacy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'japanese-pack/1',
        id: 'legacy',
        title: 'Meeting at the station',
        version: 1,
        items: [legacy],
      }),
    ),
  })
  await click(page, 'Install pack')
  await expect(page.getByText('Meeting at the station installed.')).toBeVisible()
  await page.getByLabel('Search').fill(legacy.jp)
  await page.locator('summary').first().click()
  await click(page, 'Play sentence: ' + legacy.example)
  await expect(page.locator('body')).toHaveAttribute('data-said', legacy.example)
  await clickInCard(page, 'Build in English')
  const prompt = page.locator('.exercise .jp')
  await expect(prompt).toContainText(legacy.kana)
  await expect(prompt).toContainText(legacy.jp)
  await page.screenshot({ path: info.outputPath('long-legacy.png') })
  expect(await prompt.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
  await click(page, 'Hide reading for ' + legacy.jp)
  await expect(prompt.locator('.stacked span')).toBeHidden()
  const bank = page.getByRole('group', { name: 'Available tiles' })
  const solution = legacy.en.slice(0, -1).split(' ')
  await expect(bank.getByRole('button')).toHaveCount(solution.length * 2)
  for (const name of solution)
    await bank.getByRole('button', { name, exact: true, disabled: false }).click()
  await click(page, 'Check answer')
  await expect(page.getByText('Correct', { exact: true })).toBeVisible()
})
