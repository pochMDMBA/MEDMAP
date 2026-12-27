// The previous standalone release is kept byte-for-byte as the artwork pack.
// Copy only its font declarations and static catalog. Never run the archived UI.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { Script } from 'node:vm'
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
const pack = read('artwork/medmap-v1.html')
const inter = pack.split('<style>')[1].split(':root')[0].trim()
function extract(name, end) {
  const start = pack.indexOf('const '+name+'=')
  const stop = pack.indexOf(end, start)
  if (start < 0 || stop < 0) throw Error('Missing artwork section: '+name)
  return JSON.parse(pack.slice(start+name.length+7,stop).trim().replace(/;$/, ''))
}
const systems = extract('systems', 'const assets=')
const assets = extract('assets', '/* Reused')
for(const {maps} of systems) for(const {key} of maps)
  if(key !== '-' && !assets[key]) throw Error('Missing illustration: '+key)
const catalog = 'const systems='+JSON.stringify(systems)+';\nconst assets='+JSON.stringify(assets)+';'
const page = read('src/template.html')
  .replace('/* INTER */', () => inter)
  .replace('/* STYLES */', () => read('src/medmap.css'))
  .replace('/* ARTWORK */', () => catalog)
  .replace('/* APP */', () => ['medmap','cards','editor','library','export'].map(file=>read('src/'+file+'.js')).join('\n')+'\nrestore()\n')
new Script(page.split('<script>')[1].split('</script>')[0])
mkdirSync(new URL('dist/',import.meta.url), {recursive:true})
writeFileSync(new URL('dist/index.html',import.meta.url),page)
console.log('Built standalone MedMap with',Object.keys(assets).length,'illustrations')
