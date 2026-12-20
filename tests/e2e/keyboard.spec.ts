import { expect, test, type Page } from '@playwright/test'

const editor = (page: Page) => page.locator('main textarea')
const tap = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).tap()
const selection = (page: Page) => editor(page).evaluate((el: HTMLTextAreaElement) =>
  [el.selectionStart, el.selectionEnd, el.selectionDirection])
const scrollTop = (page: Page) => editor(page).evaluate(el => el.scrollTop)

// Simulate a keyboard that only resizes the visual viewport, leaving the layout viewport intact.
async function keyboardHeight(page: Page, height: number) {
  await page.evaluate(async height => {
    const viewport = window.visualViewport!
    Object.defineProperty(viewport, 'height', { configurable: true, value: innerHeight - height })
    viewport.dispatchEvent(new Event('resize'))
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  }, height)
}

async function bottomGap(page: Page, row: number) {
  return editor(page).evaluate((el, row) => {
    const style = getComputedStyle(el)
    const bottom = parseFloat(style.paddingTop) + row * parseFloat(style.lineHeight)
    return el.clientHeight + el.scrollTop - bottom
  }, row)
}

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('本文タップ後、キーボードが段階的に開いてもカーソル行を最下部に表示する', async ({ page }, info) => {
  const field = editor(page)
  await field.fill('x\n'.repeat(19) + 'x')
  await tap(page, 'キーボードを閉じる')
  const row = 17
  const y = await field.evaluate((el, row) => {
    const style = getComputedStyle(el)
    return parseFloat(style.paddingTop) + (row - 0.5) * parseFloat(style.lineHeight)
  }, row)
  await field.tap({ position: { x: 22, y } })
  await expect(page.locator('.stats')).toContainText('17行')
  const before = await selection(page)
  for (const height of [220, 340]) {
    await keyboardHeight(page, height)
    await expect.poll(() => bottomGap(page, row)).toBeCloseTo(0, 0)
    expect(await selection(page)).toEqual(before)
  }
  await expect(field).toBeFocused()
  await page.screenshot({ path: info.outputPath('keyboard.png') })
})

test('ボタンで標準入力に戻ると折り返した行の移動端が最下部に収まり、選択方向を保つ', async ({ page }) => {
  const field = editor(page)
  await field.fill('0123456789'.repeat(70))
  // Pick a character on the 16th visual row of one long logical line.
  const row = 16
  const offset = await page.locator('.measure > div').evaluate((mirror, row) => {
    const range = document.createRange()
    const node = mirror.firstChild!
    range.selectNodeContents(node)
    const target = range.getClientRects()[row - 1].top
    for (let i = 0; i < node.textContent!.length; i++) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      if (range.getBoundingClientRect().top === target) return i + 2
    }
    throw new Error('折り返した行が見つかりません')
  }, row)
  await field.evaluate((el: HTMLTextAreaElement, offset) => {
    el.setSelectionRange(offset, el.value.length, 'backward')
    el.scrollTop = 0
  }, offset)
  await tap(page, 'キーボードを閉じる')
  await tap(page, '標準キーボードを表示')
  const before = await selection(page)
  expect(before).toEqual([offset, 700, 'backward'])
  await page.setViewportSize({ width: 390, height: 480 })
  await expect.poll(() => bottomGap(page, row)).toBeCloseTo(0, 0)
  expect(await selection(page)).toEqual(before)
})

test('カーソル行がすでに見える場合は開閉時もスクロール位置を保つ', async ({ page }) => {
  const field = editor(page)
  await field.fill('x\n'.repeat(50))
  const row = 30
  const initial = await field.evaluate((el: HTMLTextAreaElement, row) => {
    const style = getComputedStyle(el)
    el.setSelectionRange((row - 1) * 2, (row - 1) * 2)
    el.scrollTop = parseFloat(style.paddingTop) + row * parseFloat(style.lineHeight) - el.clientHeight + 305
    return el.scrollTop
  }, row)
  expect(initial).toBeGreaterThan(0)
  await tap(page, 'キーボードを閉じる')
  await tap(page, '標準キーボードを表示')
  await keyboardHeight(page, 300)
  expect(await bottomGap(page, row)).toBeCloseTo(5, 0)
  expect(await scrollTop(page)).toBe(initial)
  await tap(page, 'キーボードを閉じる')
  await keyboardHeight(page, 0)
  expect(await scrollTop(page)).toBe(initial)
})
