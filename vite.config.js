import {defineConfig} from 'vite'
import {unzipSync} from 'fflate'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve,sep} from 'node:path'
import {plugin} from './local.js'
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
const manifest=JSON.parse(readFileSync('public/manifest.webmanifest','utf8'))
manifest.start_url=manifest.scope='./'
for(const icon of manifest.icons)icon.src=icon.src.replace(/^\//,'')
writeFileSync('public/manifest.webmanifest',JSON.stringify(manifest))
writeFileSync('public/sw.js',readFileSync('pages-sw.js'))

export default defineConfig(({mode})=>({
 base:mode==='pages'?'/Collecteka/':'/',
 server:{host:'127.0.0.1',cors:false},
 plugins:[{name:'collecteka-local',configureServer:plugin}]
}))
