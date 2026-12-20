import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('package.json', 'utf8'))

test('ホーム画面からの起動先、アイコン、配信範囲', async ({ page, request, baseURL }) => {
  await page.goto('./')
  const manifestURL = new URL('manifest.webmanifest', baseURL)
  const manifest = page.locator('link[rel="manifest"]')
  expect(await manifest.evaluate((el: HTMLLinkElement) => el.href)).toBe(manifestURL.href)
  const response = await request.get(manifestURL.href)
  expect(response.ok()).toBe(true)
  const data = await response.json()
  expect(data).toMatchObject({ name: 'pastepad', short_name: 'pastepad', display: 'standalone', lang: 'ja' })
  for (const field of ['id','start_url','scope']) {
    expect(new URL(data[field], manifestURL).href).toBe(baseURL)
  }
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  const icons = [...data.icons, { src: apple, sizes: '180x180' }]
  expect(icons).toEqual(expect.arrayContaining([
    expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
    expect.objectContaining({ sizes: '512x512', type: 'image/png' }),
    expect.objectContaining({ purpose: 'maskable' }),
  ]))
  for (const icon of icons) {
    const url = new URL(icon.src, manifestURL).href
    expect(url.startsWith(baseURL!)).toBe(true)
    const image = await request.get(url)
    expect(image.headers()['content-type']).toContain('image/png')
    const png = await image.body()
    expect(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20)).toBe(icon.sizes)
  }
  const csp = page.locator('meta[http-equiv="Content-Security-Policy"]')
  await expect(csp).toHaveAttribute('content', /connect-src 'none'.*manifest-src 'self'.*worker-src 'self'/)
})

test('オフラインでの再起動、編集、保存、アプリ専用キャッシュの更新', async ({ page, context, baseURL }) => {
  await page.goto('./icon-180.png')
  const prefix = 'pastepad:shell:' + baseURL + ':'
  await page.evaluate(async key => {
    await caches.open(key + 'obsolete')
    await caches.open('other:app')
  }, prefix)

  await page.goto('./')
  await page.getByRole('button',{name:'設定'}).tap()
  await expect(page.getByText('アプリのバージョン')).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(version)
  await expect(page.getByText('オフラインで利用できます。')).toBeVisible({ timeout: 10000 })
  await page.getByRole('button',{name:'閉じる',exact:true}).tap()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const worker = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    return { scope: registration.scope, url: registration.active?.scriptURL }
  })
  expect(worker).toEqual({ scope: baseURL, url: baseURL + 'sw.js' })

  const memo = 'テスト用のメモ📋'
  await page.getByLabel('メモ本文').fill(memo)
  await page.getByRole('button',{name:'バーチャルキー',exact:true}).tap()
  await expect(page.locator('.stats')).toContainText('保存済み')
  await context.setOffline(true)
  const offline = await context.newPage()
  await page.close()
  await offline.goto('./')
  await expect(offline.getByLabel('メモ本文')).toHaveValue(memo)
  await expect(offline.getByLabel('バーチャルキー操作')).toHaveCount(0)
  await offline.getByLabel('メモ本文').fill(memo + '追記')
  await expect(offline.locator('.stats')).toContainText('保存済み')
  await offline.reload()
  await expect(offline.getByLabel('メモ本文')).toHaveValue(memo + '追記')
  await offline.getByRole('button',{name:'設定'}).tap()
  await expect(offline.getByRole('definition')).toHaveText(version)

  const cache = await offline.evaluate(async key => {
    const names = await caches.keys()
    const app = await caches.open(names.find(name => name.startsWith(key))!)
    return { names, urls: (await app.keys()).map(req => req.url) }
  }, prefix)
  expect(cache.names).toContain('other:app')
  expect(cache.names).not.toContain(prefix + 'obsolete')
  expect(cache.names).toHaveLength(2)
  const files = await offline.locator('script[src], link[href]').evaluateAll(nodes =>
    nodes.map(n => (n as HTMLLinkElement).href || (n as HTMLScriptElement).src))
  expect(cache.urls.sort()).toEqual([...files, baseURL+'index.html', baseURL+'icon-512.png'].sort())
  await context.setOffline(false)
})

test('Service Workerを登録できない環境でもメモを使える', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { register: () => Promise.reject(new DOMException('blocked', 'SecurityError')) },
    })
  })
  await page.goto('./')
  await page.getByLabel('メモ本文').fill('登録失敗時のメモ')
  await page.getByRole('button',{name:'設定'}).tap()
  await expect(page.getByText(/オフライン利用の準備ができません/)).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('メモ本文')).toHaveValue('登録失敗時のメモ')
})
