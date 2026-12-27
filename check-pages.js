// Fail CI before deployment if the project path or public asset bundle regresses.
import assert from 'node:assert/strict'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
const dev=process.env.COLLECTEKA_CHANNEL==='dev'
const base=dev?'/Collecteka/dev/':'/Collecteka/'
const dist=path=>readFileSync('dist/'+path,'utf8')
const assets=readdirSync('dist/assets')
const js=assets.filter(f=>f.endsWith('.js')).map(f=>dist('assets/'+f)).join('\n')
const css=assets.filter(f=>f.endsWith('.css')).map(f=>dist('assets/'+f)).join('\n')
const html=dist('index.html')
const records=JSON.parse(readFileSync('catalog.json','utf8'))
const manifest=JSON.parse(dist('manifest.webmanifest'))
function check(path){
 assert.ok(path.startsWith(base),path)
 assert.ok(existsSync('dist/'+path.slice(base.length)),path)
}
for(const hit of html.matchAll(/(?:src|href)="([^"]+)"/g))check(hit[1])
for(const hit of css.matchAll(/url\((\/[^)]+)\)/g))check(hit[1])
assert.ok(js.includes(base)&&css.includes(base+'cover.webp'))
assert.equal(manifest.scope,'./')
assert.equal(manifest.start_url,'./')
for(const entry of manifest.icons)check(base+entry.src)
for(const r of records)if(r.img)check(base+r.img.slice(1))
for(const file of ['sw.js','market.json','ocr/tesseract.min.js','ocr/worker.min.js','ocr/tesseract-core-lstm.js','ocr/tesseract-core-lstm.wasm','ocr/eng.traineddata','ocr/rus.traineddata','reference-archive.json','vision-9463.onnx','ort-1.22.0.wasm','ai-worker.js','ai-runtime.js','ai-loader.js','ai-license.txt','labelmap.vectors.json','motifs.vectors.json','neural.js','neighbors.json'])check(base+file)
assert.deepEqual(JSON.parse(dist('supplement.json')),{})
assert.doesNotMatch(js,/signin-with-chatgpt|collecteka\.chaossliders\.chatgpt\.site|ChatGPT|Gemini|gemini.google.com/)
for(const path of ['ai-model.zip','assets.zip','.env','.git','node_modules','local.js','service.js','schema.sql'])assert.ok(!existsSync('dist/'+path))
console.log('GitHub Pages build checked for project URLs, catalog, PWA, private data exclusions and OCR.')
const build=JSON.parse(dist('version.json'))
assert.equal(build.version,JSON.parse(readFileSync('package.json')).version)
assert.equal(build.channel,dev?'dev':'main')
assert.equal(build.commit,process.env.COLLECTEKA_COMMIT||'local')
assert.ok(js.includes(dev?'https://collecteka-dev-api.chaossliders.chatgpt.site':'https://collecteka-community.chaossliders.chatgpt.site'))
if(!dev)assert.doesNotMatch(build.version,/-dev/)
console.log(build)
const extra=JSON.parse(dist('museum.json'))
assert.ok(extra.length>15000)
assert.equal(new Set(extra.map(r=>r[0])).size,extra.length)
assert.ok(extra.every(r=>/^(met|cma)\d+$/.test(r[0])&&r[2]&&r[5]<=r[6]))
