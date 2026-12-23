import { expect, test, type Page } from '@playwright/test'
import manifest from '../package.json' with { type: 'json' }
import { starter } from '../src/content'
import { exportData, record, type Profile } from '../src/model'

const { version } = manifest
const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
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
    items: [{ ...starter.items[0], jp: '本', kana: 'ほん', en: 'Book' }],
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
  await page.getByLabel('Search').fill('Book')
  await expect(page.getByText('本', { exact: true })).toBeVisible()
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
  await expect(page.getByText('1 entries · v2')).toBeVisible()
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

test('hint, self-rating, dictation and Japanese playback', async ({ page }) => {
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
  await click(page, 'Check answer')
  await click(page, 'Finish')
  await page.reload()
  await click(page, 'Start practice')
  await click(page, 'Play slowly')
  await expect(page.locator('body')).toHaveAttribute('data-said', 'やま')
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
