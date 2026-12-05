import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
export async function buildMurmuration(root=fileURLToPath(new URL('../',import.meta.url))){
  const [html,css,core,app,license]=await Promise.all(['murmuration.html','murmuration.css','murmuration-core.js','murmuration.js','third-party/three-LICENSE.txt'].map(name=>readFile(resolve(root,name),'utf8')))
  const js=`/*\n${license}\n*/\n${core.replace(/^export /gm,'')}\n${app.replace(/^import .*\n/gm,'')}`
  if(/<\/script/i.test(js)||/<\/style/i.test(css))throw Error('Unexpected closing tag in source')
  const bundled=html.replace('<link rel="stylesheet" href="./murmuration.css">',()=>`<style>\n${css}\n</style>`).replace('<script type="module" src="./murmuration.js"></script>',()=>`<script type="module">\n${js}\n</script>`)
  await mkdir(resolve(root,'dist'),{recursive:true})
  await writeFile(resolve(root,'dist/murmuration.html'),bundled)
  await writeFile(resolve(root,'dist/murmuration-study.html'),bundled)
  await writeFile(resolve(root,'murmuration-study.html'),bundled)
  console.log(`Built self-contained murmuration study (${Math.round(Buffer.byteLength(bundled)/1024)} KB)`)
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await buildMurmuration()
