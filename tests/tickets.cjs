const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {buildSlips,select} = vm.runInNewContext(
  fs.readFileSync('assets/model.js','utf8')+'\n'+fs.readFileSync('assets/tickets.js','utf8')+'\n;({buildSlips,select})',
  {key:f=>f.home,openGame:f=>!f.done}
)
const match=(home,q,price,when=Date.now())=>{
  const model={a:{n:12},b:{n:12},markets:{'1':.62},prices:{'1':q}}
  const {picks}=select(model,price?{'1':[{price,time:when}]}:{},'Tutti')
  return {home,time:'20:00',model,picks}
}
const a=match('A',1.45,1.43),b=match('B',1.42,1.4)
const build=(rows,only=false,skip=[])=>buildSlips(rows,'Tutti',only,new Set(skip)).best
assert.equal(build([a,b],true)[2].total,1.43*1.4)
assert.equal(build([a,a])[2],undefined)
assert.equal(build([a,b],false,['A|1'])[2],undefined)
assert.equal(build([a,{...b,done:true}])[2],undefined)
assert.equal(build([a,match('B',1.4)],true)[2],undefined)
assert.equal(build([a,match('B',1.4,1.4,Date.now()-22000000)])[2],undefined)
assert.equal(build([a,match('B',1.4)])[2].total,1.43*1.4)
assert.equal(build([a,match('B',1.9)])[2],undefined)
for(const t of [2,3,10,20]){
 const games=Array.from({length:5},(_,i)=>match(String(i),t**.2))
 assert.ok(Math.abs(build(games)[t].total-t)<1e-6)
}
