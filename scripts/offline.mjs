import { build } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { notices } from './notices.mjs'

// Vite inlines the data, fonts and SVG. Emit the remaining JS and CSS inside
// the HTML so a file:// copy can run with no module fetches or web server.
const result = await build({
  configFile: false,
  base: './',
  logLevel: 'error',
  build: {
    write: false,
    target: 'es2022',
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const items = result.output
function source(suffix) {
  const item = items.find((out) => out.fileName.endsWith(suffix))
  if (!item) throw new Error('Missing build output ' + suffix)
  return item.type === 'chunk' ? item.code : item.source
}
const html = source('.html')
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => '<script type="module">' + source('.js').replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + source('.css') + '</style>')
  .replace(
    '</body>',
    () =>
      '<template id="licenses">' +
      notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  )
if (/(?:href|src)="\.\/assets\//.test(html)) throw new Error('Unexpected external asset')
await mkdir('offline', { recursive: true })
await writeFile('offline/lantern.html', html)
console.log('Wrote local offline/lantern.html,', Buffer.byteLength(html), 'bytes')
