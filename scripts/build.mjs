import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { DEMO, validateJourney } from '../engine.js'
import { buildMurmuration } from './build-murmuration.mjs'

export const root = fileURLToPath(new URL('../', import.meta.url))

export async function build() {
  await buildMurmuration(root)
  const [template, css, engine, renderer, app] = await Promise.all(
    ['index.html', 'style.css', 'engine.js', 'light-renderer.js', 'app.js'].map((name) => readFile(resolve(root, name), 'utf8')),
  )
  const script = `${engine.replace(/^export /gm, '')}\n${renderer.replace(/^export /gm, '')}\n${app.replace(/^import .*from '\.\/[^']+'\n/gm, '')}`
  if (/<\/script/i.test(script) || /<\/style/i.test(css)) throw new Error('Unexpected closing tag in bundled source')
  const html = template
    .replace('<link rel="stylesheet" href="./style.css">', () => `<style>\n${css}\n</style>`)
    .replace('<script type="module" src="./app.js"></script>', () => `<script type="module">\n${script}\n</script>`)
  const destination = resolve(root, 'dist')
  await mkdir(destination, { recursive: true })
  await mkdir(resolve(destination, 'examples'), { recursive: true })
  await Promise.all([
    writeFile(resolve(destination, 'index.html'), html),
    writeFile(resolve(destination, 'wildlink-companion.html'), html),
    writeFile(resolve(root, 'wildlink-companion.html'), html),
    writeFile(resolve(destination, 'journey-example.json'), `${JSON.stringify(validateJourney(DEMO), null, 2)}\n`),
    writeFile(resolve(destination, 'engine.js'), engine),
    writeFile(resolve(destination, '.nojekyll'), ''),
    readFile(resolve(root, 'examples/colour-window.html')).then((content) => writeFile(resolve(destination, 'examples/colour-window.html'), content)),
  ])
  try { await writeFile(resolve(destination,'wildlink-macos.zip'),await readFile(resolve(root,'wildlink-macos.zip'))) } catch (error) { if(error.code !== 'ENOENT') throw error }
  console.log(`Built dependency-free offline companion (${Math.round(Buffer.byteLength(html) / 1024)} KB) → wildlink/dist`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await build()
