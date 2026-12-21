import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { expect, it } from 'vitest'
import renovate from '../../renovate.json'

it('Renovate と pnpm の待機期間が一致し、依存更新は手動でマージする', () => {
  const minutes = parse(readFileSync('pnpm-workspace.yaml', 'utf8')).minimumReleaseAge
  expect(renovate.minimumReleaseAge).toBe(`${minutes / (24 * 60)} days`)
  expect(renovate.minimumReleaseAgePackageManagerSync).toBe(true)
  expect(renovate.internalChecksFilter).toBe('strict')
  expect(renovate.automerge).toBe(false)
})

it('CI は mise でツールを用意し、pnpm のキャッシュと7日間の待機設定を使う', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'))
  const [, setupTools, cache] = workflow.jobs.verify.steps
  expect(setupTools.uses).toMatch(/^jdx\/mise-action@/)
  expect(cache.uses).toMatch(/^actions\/setup-node@/)
  expect(cache.with).toEqual({ cache: 'pnpm' })
  expect(parse(readFileSync('pnpm-workspace.yaml', 'utf8')).minimumReleaseAge).toBe(7 * 24 * 60)
})

it('main の push と手動実行の成功時だけ dist を公開する', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml','utf8'))
  expect(workflow.on).toEqual({ pull_request: { branches: ['main'] }, push: { branches: ['main'] }, workflow_dispatch:null })
  const { verify, deploy } = workflow.jobs
  expect(verify.permissions).toEqual({ contents:'read' })
  expect(verify.steps.filter((s:{run?:string}) => s.run).map((s:{run:string}) => s.run)).toEqual([
    'pnpm install --frozen-lockfile','pnpm run typecheck','pnpm run test:unit','pnpm run build',
    'pnpm exec playwright install --with-deps webkit chromium','pnpm run test:e2e',
  ])
  const upload = verify.steps.at(-1)
  const condition = "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main'"
  expect(upload.uses).toMatch(/^actions\/upload-pages-artifact@/)
  expect(upload.with).toEqual({ path:'dist/' })
  expect(upload.if).toBe('success() && '+condition)
  expect(deploy.needs).toBe('verify')
  expect(deploy.if).toBe("needs.verify.result == 'success' && "+condition)
  expect(deploy.permissions).toEqual({ pages:'write','id-token':'write' })
  expect(deploy.concurrency).toEqual({group:'github-pages','cancel-in-progress':false})
  expect(deploy.steps).toHaveLength(1)
  expect(deploy.steps[0].uses).toMatch(/^actions\/deploy-pages@/)
})
