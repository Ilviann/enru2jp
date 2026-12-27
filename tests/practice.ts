import { expect, type Page } from '@playwright/test'
import manifest from '../package.json' with { type: 'json' }

export const { version } = manifest
export const click = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click()
export const go = async (p: Page) => {
  await p.goto('./')
  await expect(p.getByText('Offline ready')).toBeVisible()
  await expect(p.locator('.top .status .version')).toHaveText('v' + version)
  await p.evaluate(() => document.fonts.ready)
}

export async function simulatedVoice(page: Page) {
  // Headless Edge has no Japanese voice. Stub only the device speech API.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', {
      value: Object.assign(new EventTarget(), {
        getVoices: () =>
          document.body?.dataset.voice === 'none'
            ? []
            : [
                {
                  lang: 'ja-JP',
                  name: 'Test Japanese',
                  localService: document.body?.dataset.voice !== 'remote',
                },
              ],
        cancel: () => {
          document.body.dataset.stopped = 'yes'
        },
        speak: (m: SpeechSynthesisUtterance) => {
          document.body.dataset.said = m.text
          document.body.dataset.speed = String(m.rate)
          document.body.dataset.language = m.lang
          delete document.body.dataset.stopped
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

export async function openCard(page: Page, jp: string, type?: string) {
  await click(page, 'Library')
  if (type) await page.getByLabel('Filter by type').selectOption(type)
  await page.getByLabel('Search').fill(jp)
  const entry = page
    .locator('summary')
    .filter({ has: page.locator('b').filter({ hasText: new RegExp('^' + jp + '$') }) })
  await entry.first().locator('svg').click()
}
