import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self'", "connect-src 'none'", "form-action 'none'",
  "object-src 'none'", "base-uri 'none'", "manifest-src 'self'", "worker-src 'self'",
].join('; ')

export default defineConfig({
  base: '/pastepad/',
  plugins: [vue(), {
    name: 'pastepad-production',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`)
    },
    async writeBundle({ dir }, bundle) {
      if (!dir) this.error('Missing output directory')
      const ts = await import('typescript')
      const worker = ts.transpileModule(readFileSync('src/sw.ts', 'utf8'), {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
      }).outputText
      // Only the application shell belongs in the cache. Exclude source maps and test output.
      const files = [
        'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
        ...Object.keys(bundle).filter(name => /^assets\/.+\.(js|css)$/.test(name)).sort(),
      ]
      const hash = createHash('sha256').update(worker)
      for (const file of files) hash.update(file).update(readFileSync(join(dir, file)))
      const build = { version: hash.digest('hex'), files }
      writeFileSync(join(dir, 'sw.js'), `const build = ${JSON.stringify(build)};\n${worker}`)
    },
  }],
})
