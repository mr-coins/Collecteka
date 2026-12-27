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
export default defineConfig({
 server:{host:'127.0.0.1',cors:false},
 plugins:[{name:'collecteka-local',configureServer:plugin}]
})
