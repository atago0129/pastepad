import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const policy = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
  "img-src 'self'", "connect-src 'none'", "form-action 'none'",
  "object-src 'none'", "base-uri 'none'",
].join('; ')

export default defineConfig({
  base: '/pastepad/',
  plugins: [vue(), {
    name: 'production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`)
    },
  }],
})
