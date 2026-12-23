import { expect, test, type Page } from '@playwright/test'
import { starter } from '../src/content'

const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
const go = async (p: Page) => {
  await p.goto('./')
  await expect(p.getByText('Offline ready')).toBeVisible()
  await p.evaluate(() => document.fonts.ready)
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
  await click(page, 'Continue')
  for (const ans of ['shi', 'Tree', 'Station', 'Music', 'Water, please']) {
    await click(page, ans)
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
