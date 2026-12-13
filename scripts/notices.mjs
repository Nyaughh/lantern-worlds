import { readFile, writeFile, mkdir } from 'node:fs/promises'

// Retain each package's original copyright and license text in both builds.
const sources = [
  ['Lantern Worlds', 'LICENSE'],
  ['Assets and credits', 'docs/credits.md'],
  ['Lantern engine', 'node_modules/@nyaughh/lantern/LICENSE'],
  ['Three.js', 'node_modules/three/LICENSE'],
  ['Anton', 'node_modules/@fontsource/anton/LICENSE'],
  ['Oswald', 'node_modules/@fontsource/oswald/LICENSE'],
  ['Manrope', 'node_modules/@fontsource/manrope/LICENSE'],
]
const sections = await Promise.all(
  sources.map(async ([name, file]) => name + '\n\n' + (await readFile(file, 'utf8')).trim()),
)
export const notices = sections.join('\n\n') + '\n'
await mkdir('site', { recursive: true })
await writeFile('site/NOTICE.txt', notices)
