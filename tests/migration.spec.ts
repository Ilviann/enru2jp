import { test, expect } from '@playwright/test'
import { starter, placement } from '../src/content'
import { identity, record, type Item, type Profile } from '../src/model'

test('a tab on the old version can close and let the waiting upgrade proceed', async ({
  page,
  context,
}) => {
  const old = await context.newPage()
  await old.route('**/legacy.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<body></body>' }),
  )
  await old.goto('./legacy.html')
  await old.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('japanese-tutor:/enru2jp/', 1)
        open.onupgradeneeded = () => open.result.createObjectStore('local')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const tx = open.result.transaction('local', 'readwrite')
          tx.objectStore('local').put(
            { packs: [], profile: new Map(), mode: 'Headphones', placementStep: 2, revision: 6 },
            'state',
          )
          tx.oncomplete = () => resolve()
          tx.onabort = () => reject(tx.error)
          Object.assign(window, { oldConnection: open.result })
        }
      }),
  )
  await page.goto('./')
  await expect(page.getByText(/Close other Japanese Tutor tabs/)).toBeVisible()
  await old.close()
  await expect(page.getByText(/2 of 6 questions complete/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Headphones/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a v1 database opens offline after upgrade and practice leaves the large pack untouched', async ({
  page,
  context,
}) => {
  const scope = 'japanese-tutor:/enru2jp/'
  await page.route('**/seed.html', (r) => r.fulfill({ contentType: 'text/html', body: '<body></body>' }))
  await page.goto('./seed.html')
  // Only test data is used. Seed a snapshot from the previous single-record schema.
  const cards: Item[] = starter.items.filter((i) => i.kind === 'word')
  const items = Array.from({ length: 3043 }, (_, n) => {
    const original = { ...cards[n % cards.length] }
    delete original.exercises
    const prefix = 'ぬ'.repeat(1 + Math.floor(n / cards.length))
    return { ...original, jp: prefix + original.jp, kana: prefix + original.kana }
  })
  const pack = { format: 'japanese-pack/1', id: 'load', title: 'Large import', version: 7, items }
  let profile: Profile = new Map()
  for (const i of [placement[0], ...items.slice(0, 99)])
    profile = record(profile, i, 'Reading', 'independent')
  await page.evaluate(
    async ({ scope, pack, entries }) => {
      await new Promise<void>((resolve, reject) => {
        const db = indexedDB.open(scope, 1)
        db.onupgradeneeded = () => db.result.createObjectStore('local')
        db.onerror = () => reject(db.error)
        db.onsuccess = () => {
          const tx = db.result.transaction('local', 'readwrite')
          tx.objectStore('local').put(
            { packs: [pack], mode: 'Silent', placementStep: 1, profile: new Map(entries), revision: 88 },
            'state',
          )
          tx.oncomplete = () => {
            db.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      })
    },
    { scope, pack, entries: [...profile] },
  )
  await page.goto('./')
  await expect(page.getByText('Offline ready')).toBeVisible()
  await expect(page.getByRole('button', { name: /Silent/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await context.setOffline(true)
  expect((await page.reload())?.fromServiceWorker()).toBe(true)
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await expect(page.locator('.pack').filter({ hasText: 'Large import' })).toContainText(
    '3043 entries · v7',
  )
  await page.getByRole('button', { name: 'Study', exact: true }).click()
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await expect(page.locator('.sessionTop')).toContainText('Placement · 2 of 6')
  await page.evaluate(() => {
    const timings: { store: string; time: number }[] = []
    Object.assign(window, { timings })
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (value, key) {
      const metric = { store: this.name, time: 0 }
      timings.push(metric)
      const now = performance.now()
      this.transaction.addEventListener('complete', () => {
        metric.time = performance.now() - now
      })
      return put.call(this, value, key)
    }
  })
  await page.getByRole('button', { name: placement[1].en, exact: true }).click()
  await expect(page.locator('.feedback')).toContainText('Correct')
  const timings = await page.evaluate(
    () => (window as unknown as { timings: { store: string; time: number }[] }).timings,
  )
  expect(timings.map((m) => m.store).sort()).toEqual(['local', 'progress', 'progress', 'progress'])
  console.log('4,576 entries, practice write transaction in ms', timings[0].time)
  const saved = await page.evaluate(
    async ({ scope, key }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open(scope)
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const tx = db.transaction(['local', 'progress', 'packs'])
      const get = (name: string, key: string) =>
        new Promise((resolve, reject) => {
          const read = tx.objectStore(name).get(key)
          read.onsuccess = () => resolve(read.result)
          read.onerror = () => reject(read.error)
        })
      const [old, session, score] = await Promise.all([
        get('local', 'state'),
        get('local', 'session'),
        get('progress', key),
      ])
      db.close()
      return { old, session, score }
    },
    { scope, key: identity(placement[0]) },
  )
  expect(saved.old).toBeUndefined()
  expect(saved.session).toEqual({ placementStep: 2, revision: 89 })
  expect(saved.score).toEqual(profile.get(identity(placement[0])))
  await page.reload()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.sessionTop')).toContainText('Placement · 3 of 6')
})
