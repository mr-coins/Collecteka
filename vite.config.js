import {gunzipSync} from 'node:zlib'
import {defineConfig} from 'vite'
import {unzipSync} from 'fflate'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve,sep} from 'node:path'
import {plugin} from './local.js'
const dev=process.env.COLLECTEKA_CHANNEL==='dev'
const build={channel:dev?'dev':'main',version:JSON.parse(readFileSync('package.json')).version,commit:process.env.COLLECTEKA_COMMIT||'local'}
const root=resolve('public')
for(const [name,bytes] of Object.entries(unzipSync(readFileSync('assets.zip')))){
 const target=resolve(root,name)
 if(!target.startsWith(root+sep))throw Error('Invalid catalog asset path')
 mkdirSync(dirname(target),{recursive:true})
 writeFileSync(target,bytes)
}
for(const size of [192,512]){
 const name=`icon-${size}.png`
 writeFileSync(root+sep+name,readFileSync(name))
}
writeFileSync(root+sep+"museum.json",unzipSync(readFileSync("museum.zip"))["museum.json"])
writeFileSync('public/ocr/rus.traineddata',gunzipSync(readFileSync('node_modules/@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz')))
writeFileSync('public/reference-archive.json','{}')
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
writeFileSync(root+sep+'version.json',JSON.stringify(build))
if(dev){manifest.name='Collecteka Dev';manifest.short_name='Collecteka Dev'}
manifest.start_url=manifest.scope='./'
for(const icon of manifest.icons)icon.src=icon.src.replace(/^\//,'')
writeFileSync('public/manifest.webmanifest',JSON.stringify(manifest))
writeFileSync('public/sw.js',readFileSync('pages-sw.js'))

export default defineConfig(({mode})=>({
 base:mode==='pages'?(dev?'/Collecteka/dev/':'/Collecteka/'):'/',
 define:{__BUILD_INFO__:JSON.stringify(build)},
 server:{host:'127.0.0.1',cors:false},
 plugins:[{name:'collecteka-local',configureServer:plugin}]
}))
