const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {buildSlips,select} = vm.runInNewContext(
  fs.readFileSync('assets/model.js','utf8')+'\n'+fs.readFileSync('assets/tickets.js','utf8')+'\n;({buildSlips,select})',
  {key:f=>f.home,openGame:f=>!f.done}
)
const match=(home,q,price,when=Date.now())=>{
  const model={a:{n:12,venue:6,counts:{1:4}},b:{n:12,venue:6,counts:{1:3}},markets:{'1':.62},prices:{'1':q}}
  const {picks}=select(model,price?{'1':[{price,time:when,source:'Football-Data'}]}:{},'Tutti')
  return {home,time:'20:00',model,picks}
}
const a=match('A',1.45,1.43),b=match('B',1.42,1.4)
const build=(rows,only=false,skip=[])=>buildSlips(rows,'Tutti',only,new Set(skip)).best
assert.equal(build([a,b],true)[2].total,1.43*1.4)
assert.equal(build([a,a])[2],undefined)
assert.equal(build([a,b],false,['A|1'])[2],undefined)
assert.equal(build([a,{...b,done:true}])[2],undefined)
assert.equal(build([a,match('B',1.4)],true)[2],undefined)
assert.equal(build([a,match('B',1.4,1.4,Date.now()-44000000)])[2],undefined)
assert.equal(build([a,match('B',1.4)])[2],undefined)
assert.equal(build([a,match('B',1.9)])[2],undefined)
for(const [t,n] of [[2,2],[3,2],[10,5],[20,6]]){
 const games=Array.from({length:n},(_,i)=>match(String(i),0,t**(1/n)))
 assert.ok(Math.abs(build(games)[t].total-t)<1e-6)
}
const weak=match('W',1.4,1.4)
weak.model.a.counts[1]=0
assert.equal(build([a,weak])[2],undefined)
const comparison=match('C',1.4,1.4)
comparison.picks[0].source='Betscanner'
assert.equal(build([a,comparison],true)[2],undefined)
assert.ok(build([a,comparison])[2])
