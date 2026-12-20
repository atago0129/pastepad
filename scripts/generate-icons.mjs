// Run with mise exec -- node scripts/generate-icons.mjs after installing Chromium.
import { chromium } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'

const directory = new URL('../public/', import.meta.url)
await mkdir(directory, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const size of [180, 192, 512]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<!doctype html>
      <body style="margin:0">
        <svg style="display:block" viewBox="0 0 512 512">
          <defs>
            <linearGradient id="indigo" x2=".55" y2="1">
              <stop stop-color="#826AFF"/>
              <stop offset=".57" stop-color="#5945DF"/>
              <stop offset="1" stop-color="#3924B5"/>
            </linearGradient>
          </defs>
          <rect width="512" height="512" fill="url(#indigo)"/>
          <rect x="133" y="118" width="246" height="291" rx="42" fill="#241691" opacity=".32"/>
          <rect x="133" y="110" width="246" height="291" rx="42" fill="white"/>
          <rect x="186" y="79" width="140" height="76" rx="32" fill="#6954ED"/>
          <rect x="201" y="94" width="110" height="46" rx="20" fill="#D6D1FF"/>
          <path d="M188 210h136M188 264h136M188 318h80"
            fill="none" stroke="#5741D6" stroke-width="24" stroke-linecap="round"/>
        </svg>`)
    await page.screenshot({ path: fileURLToPath(new URL(`icon-${size}.png`, directory)) })
  }
} finally {
  await browser.close()
}
