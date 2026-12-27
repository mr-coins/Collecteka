import assert from 'node:assert/strict'
import test from 'node:test'
import {findText,rank,inRange,years,stats} from './discover.js'
import {remoteBook,localPhotos} from './cloud.js'
import editions from './editions.js'
import {samples} from './demo.js'

test('watch filters combine maker, period and calendar years',()=>{
 const matches=editions.filter(r=>inRange(r,{brand:'Rolex',century:'20',start:1960,end:1970}))
 assert.deepEqual(matches.map(r=>r.title),['Rolex Cosmograph Daytona'])
 assert.equal(inRange({year:'XVIII век'},{start:1600,end:1699}),false)
 assert.equal(inRange({year:'дата неизвестна'},{end:2000}),false)
 assert.deepEqual(years({year:'29–27 до н. э.'}),[-29,-27])
 assert.ok(inRange({year:'29–27 до н. э.'},{century:-1}))
})
test('collector searches match maker aliases, topics and issue dates',()=>{
 const x=editions.find(r=>r.title==='Omega Seamaster')
 assert.ok(findText(x,'найди часы омега 1948','Часы'))
 assert.ok(!findText(x,'часы 1959','Часы'))
 assert.ok(editions.some(r=>findText(r,'марки с птицами','Марки')))
})
test('examples do not create activity and expired posts cannot trend',()=>{
 assert.equal(stats(samples).size,0)
 const now=Date.now()
 const scores=stats([{kind:'exchange',thread:'a',created:now},{thread:'a',created:now-999999999},{thread:'b',created:now-900000000}],now)
 assert.equal(scores.get('a').comments,1)
 assert.equal(scores.get('a').ads,1)
 assert.deepEqual(rank([{id:'a'},{id:'b'}],'hot',scores),[{id:'a'}])
})
test('sales are grouped by currency and sorted by highest recorded comparable',()=>{
 const items=[{id:1,sales:[['',240,'USD']]},{id:2,sales:[['',25,'EUR']]},{id:3,sales:[['',120,'USD'],['',300,'USD']]},{id:4}]
 assert.deepEqual(rank(items,'cost',new Map()).map(x=>x.id),[2,3,1])
})
test('cloud copy excludes photos, restores only matching device-local items',()=>{
 const book={items:[{id:'1',photos:['private']}],profile:{},fav:[],groups:[]}
 const copy=remoteBook(book)
 assert.ok(!JSON.stringify(copy).includes('private'))
 assert.deepEqual(localPhotos(copy,book),book)
 assert.deepEqual(localPhotos(copy,null),copy)
})
