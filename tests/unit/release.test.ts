import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { version } from '../../package.json'

const history = readFileSync('CHANGELOG.md', 'utf8')
const releases = Array.from(history.matchAll(/^## (.+)$/gm), match => match[1])
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

it('公開版の番号が更新履歴の先頭と一致し、通常版のSemVerで新しい順に並ぶ', () => {
  expect(releases[0]).toBe(version)
  for (const [i, release] of releases.entries()) {
    expect(release).toMatch(stable)
    if (i === 0) continue
    const newer = releases[i - 1].split('.').map(BigInt)
    const older = release.split('.').map(BigInt)
    const changed = newer.findIndex((n, j) => n !== older[j])
    expect(changed, '更新履歴のバージョンが重複しています').toBeGreaterThanOrEqual(0)
    expect(newer[changed]).toBeGreaterThan(older[changed])
    expect(newer.slice(changed + 1).every(n => n === 0n)).toBe(true)
  }
})

const base = process.env.PASTEPAD_BASE_SHA
if (base && !/^0+$/.test(base)) {
  it('配信内容を変更した場合は比較元からバージョンを上げる', () => {
    expect(base).toMatch(/^[0-9a-f]{40}$/)
    const previous = JSON.parse(execFileSync('git', ['show', base + ':package.json'], { encoding: 'utf8' }))
    expect(releases, '比較元のバージョンを更新履歴に残してください').toContain(previous.version)
    // Dependency-only updates keep the app version, regardless of who proposed them.
    const files = execFileSync('git', ['diff', '--name-only', base, '--',
      'src', 'public', 'index.html', 'vite.config.ts'], { encoding: 'utf8' })
    if (files) {
      expect(version, 'package.json の version と CHANGELOG.md を更新してください').not.toBe(previous.version)
    }
  })
}
